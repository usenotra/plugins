<?php

define('ABSPATH', __DIR__);
define('NOTRA_WC_DIR', dirname(__DIR__) . '/notra-for-woocommerce/');
foreach (array('agents', 'api', 'crawl', 'html', 'policy', 'robots') as $name) {
    require NOTRA_WC_DIR . 'includes/class-notra-' . $name . '.php';
}

function home_url() { return 'https://store.example'; }
function untrailingslashit($url) { return rtrim($url, '/'); }
function wc_get_products() { return array(); }
function get_posts() { return array(); }
function get_option() { return 1; }
function is_wp_error($response) { return $response === false; }
function wp_remote_retrieve_response_code($response) { return $response[0]; }
function wp_remote_retrieve_body($response) { return $response[1]; }
function wp_remote_retrieve_header() { return ''; }

function wp_remote_get($url, $args)
{
    global $calls, $offline;
    $calls++;
    check($args['headers']['X-Notra-Crawl-Check'] === '1', 'Mark synthetic visits');
    check($args['timeout'] * Notra_Crawl::BATCH_SIZE < 30, 'Sequential timeout budget');
    if ($offline || strpos($args['user-agent'], 'ChatGPT-User') !== false) {
        return false;
    }
    if ($url === home_url() . '/robots.txt') {
        return array(200, "Sitemap: https://store.example/custom.xml\nUser-agent: PerplexityBot\nDisallow: /");
    }
    if ($url === home_url() . '/custom.xml') {
        return array(200, '<urlset></urlset>');
    }
    if ($url === home_url() . '/llms.txt') {
        return array(200, '# Store');
    }
    if (strpos($args['user-agent'], 'ClaudeBot') !== false) {
        return array(403, '');
    }
    return array(200, '<html>Store</html>');
}

function check($condition, $message)
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function scan()
{
    global $calls;
    $state = Notra_Crawl::start();
    $expected = count($state['pending']) + 1;
    $calls = 0;
    while ($state['pending']) {
        $before = $calls;
        $state = Notra_Crawl::advance($state);
        check($calls > $before && $calls - $before <= Notra_Crawl::BATCH_SIZE, 'Batch must make bounded progress');
        check($calls <= $expected, 'Unexpected extra requests');
        check(!array_column($state['pages'], 'body'), 'Do not cache page bodies');
    }
    check($calls === $expected, 'Missing requests');
    return Notra_Crawl::report($state);
}

$offline = false;
$report = scan();
$agents = array_column($report['agents'], 'status', 'token');
check($agents['ChatGPT-User'] === 'unknown', 'Timeout is not a block');
check($agents['ClaudeBot'] === 'intentional', 'Training block');
check($agents['PerplexityBot'] === 'blocked', 'Robots rule');
check($agents['Google-Extended'] === 'ok', 'Robots-only agent');
check(array_column($report['site'], 'passed', 'id')['sitemap'], 'Custom sitemap');
$offline = true;
$report = scan();
check(array_unique(array_column($report['agents'], 'status')) === array('unknown'), 'Unreachable store');
check(!array_column($report['site'], 'passed', 'id')['homepage-index'], 'Unreachable homepage');
echo "Crawl tests passed\n";
