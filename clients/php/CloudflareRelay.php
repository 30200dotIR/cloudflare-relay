<?php
/**
 * CloudflareRelay — PHP client for Cloudflare Relay
 * ------------------------------------------------------------
 *  Usage: $r = new CloudflareRelay('https://relay.<you>.workers.dev', 'your-secret'); $r->get('https://…');
 *  • Proxy ANY HTTP request through Cloudflare Worker
 *  • Supports JSON / form / file upload / custom headers
 *  • Handles cookies, retry, timeout, logging
 *  • Optional double-hop   (Worker → Worker → target)
 *  • Optional Cloudflare-only firewall (IPs whitelist)
 *  © 2025 Armin KH – MIT
 */

class CloudflareRelay {

    /*──────── Public config ────────*/
    private string $workerUrl;          // Worker entry URL
    private string $secret;             // Per-app secret
    private bool   $useCookie;
    private string $nextHop;            // second Worker (optional)
    private bool   $allowOnlyCloudflare;

    /*──────── Internals ────────────*/
    private int    $timeout;
    private int    $retryAttempts;
    private string $logFile;
    private string $cookieFile;

    /*------------------------------------------------------------
     *  Constructor – tune behaviour per instance / app
     *------------------------------------------------------------*/
    public function __construct(
        string $workerUrl,
        string $secret,
        int    $timeout   = 10,          // seconds
        int    $retries   = 1,           // auto-retry
        string $logFile   = 'cf_relay_errors.log',
        bool   $useCookie = false,
        string $nextHop   = '',          // leave '' to disable double-hop
        bool   $cfOnly    = false        // block non-Cloudflare callers
    ) {
        $this->workerUrl      = rtrim($workerUrl, '/');
        $this->secret         = $secret;
        $this->timeout        = $timeout;
        $this->retryAttempts  = $retries;
        $this->logFile        = $logFile;
        $this->useCookie      = $useCookie;
        $this->nextHop        = rtrim($nextHop, '/');
        $this->allowOnlyCloudflare = $cfOnly;
        $this->cookieFile     = __DIR__ . '/cf_relay_cookies.txt';

        if ($cfOnly) $this->validateCloudflareIP();
    }

    /*------------------------------------------------------------
     *  Simple shortcuts
     *------------------------------------------------------------*/
    public function get(string $url, array $headers = []): array {
        return $this->request('GET', $url, null, $headers);
    }
    public function post(string $url, array|string|null $body = null, array $headers = []): array {
        return $this->request('POST', $url, $body, $headers);
    }
    public function put(string $url, array|string|null $body = null, array $headers = []): array {
        return $this->request('PUT', $url, $body, $headers);
    }
    public function patch(string $url, array|string|null $body = null, array $headers = []): array {
        return $this->request('PATCH', $url, $body, $headers);
    }
    public function delete(string $url, array $headers = []): array {
        return $this->request('DELETE', $url, null, $headers);
    }

    /*------------------------------------------------------------
     *  Core request handler
     *------------------------------------------------------------*/
    public function request(
        string            $method,
        string            $targetUrl,
        array|string|null $body    = null,
        array             $headers = []
    ): array {
        /* Assemble relay URL */
        // The secret goes in a header, not the address, so it never lands in access logs.
        $relay = $this->workerUrl . '/relay?target=' . urlencode($targetUrl);
        $headers['X-Relay-Secret'] = $this->secret;
        if ($this->nextHop !== '') $relay .= '&next=' . urlencode($this->nextHop);

        /* Ensure User-Agent always present */
        if (!$this->hasHeader($headers, 'User-Agent'))
            $headers['User-Agent'] = 'Mozilla/5.0 (CloudflareRelay)';

        $formatted = [];
        foreach ($headers as $k=>$v) $formatted[] = "$k: $v";

        /* Retry loop */
        $attempt = 0;
        do {
            [$resp,$code,$err,$info] = $this->execCurl($relay,$method,$formatted,$body);
            if ($code >= 200 && $code < 500) // success / client error
                return ['status'=>$code,'body'=>$resp,'error'=>null,'info'=>$info];
            $attempt++; usleep(500_000);
        } while ($attempt <= $this->retryAttempts);

        $this->log("FAIL $targetUrl code=$code err=$err");
        return ['status'=>0,'body'=>$resp,'error'=>$err,'info'=>$info];
    }

    /*------------------------------------------------------------
     *  Internal: run cURL
     *------------------------------------------------------------*/
    private function execCurl(string $url,string $method,array $headers,array|string|null $body): array {
        $ch = curl_init($url);
        curl_setopt_array($ch,[
            CURLOPT_RETURNTRANSFER=>true,
            CURLOPT_CUSTOMREQUEST =>$method,
            CURLOPT_TIMEOUT       =>$this->timeout,
            CURLOPT_HTTPHEADER    =>$headers
        ]);
        if ($body !== null && !in_array($method, ['GET','HEAD'], true)) curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        if ($this->useCookie){
            curl_setopt($ch,CURLOPT_COOKIEFILE,$this->cookieFile);
            curl_setopt($ch,CURLOPT_COOKIEJAR ,$this->cookieFile);
        }
        $resp = curl_exec($ch); $err=curl_error($ch);
        $info=curl_getinfo($ch); $code=$info['http_code']??0; curl_close($ch);
        return [$resp,$code,$err,$info];
    }

    /*------------------------------------------------------------*/
    private function hasHeader(array $h,string $needle):bool{
        foreach($h as $k=>$_) if(strcasecmp($k,$needle)===0) return true; return false;
    }

    private function log(string $msg):void{
        @file_put_contents($this->logFile,date('[c] ').$msg.PHP_EOL,FILE_APPEND);
    }

    /*------------------------------------------------------------
     *  Cloudflare IP whitelist  (optional)
     *------------------------------------------------------------*/
    private function validateCloudflareIP():void{
        $ranges=['173.245.48.0/20','103.21.244.0/22','103.22.200.0/22','103.31.4.0/22',
            '141.101.64.0/18','108.162.192.0/18','190.93.240.0/20','188.114.96.0/20',
            '197.234.240.0/22','198.41.128.0/17','162.158.0.0/15','104.16.0.0/13',
            '104.24.0.0/14','172.64.0.0/13','131.0.72.0/22'];
        $ip=$_SERVER['REMOTE_ADDR']??'0.0.0.0';
        foreach($ranges as $r){[$net,$bits]=explode('/',$r);
            if((ip2long($ip)&~((1<<(32-$bits))-1))==(ip2long($net)&~((1<<(32-$bits))-1)))
                return;
        } header('HTTP/1.1 403 Forbidden'); exit('Denied (non-CF IP)');
    }
}
