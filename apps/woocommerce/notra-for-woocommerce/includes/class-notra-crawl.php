<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Crawl
{
    const BROWSER_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
    const TIMEOUT = 6;
    const BATCH_SIZE = 3;

    private static function fetch_many(array $requests)
    {
        if (Notra_Api::can_send_in_parallel() && function_exists('curl_multi_exec')) {
            $prepared = array();
            foreach ($requests as $key => $request) {
                $prepared[$key] = array(
                    'url' => $request['url'],
                    'headers' => array('X-Notra-Crawl-Check' => '1', 'User-Agent' => $request['user_agent'], 'Accept' => 'text/html,text/plain;q=0.9,*/*;q=0.8'),
                    'type' => 'GET',
                    'options' => array('timeout' => self::TIMEOUT, 'connect_timeout' => self::TIMEOUT, 'follow_redirects' => true, 'verify' => true),
                );
            }
            try {
                $responses = \WpOrg\Requests\Requests::request_multiple($prepared);
            } catch (Exception $error) {
                $responses = array();
            }
            $results = array();
            foreach ($requests as $key => $request) {
                $response = isset($responses[$key]) ? $responses[$key] : null;
                $results[$key] = $response instanceof \WpOrg\Requests\Response
                    ? self::page($response->status_code, $response->url, $response->body, (string) $response->headers['x-robots-tag'], (string) $response->headers['cf-mitigated'])
                    : self::failed();
            }
            return $results;
        }

        $results = array();
        foreach ($requests as $key => $request) {
            $response = wp_remote_get($request['url'], array('headers' => array('X-Notra-Crawl-Check' => '1'), 'timeout' => self::TIMEOUT, 'user-agent' => $request['user_agent']));
            $results[$key] = is_wp_error($response)
                ? self::failed()
                : self::page(
                    (int) wp_remote_retrieve_response_code($response),
                    $request['url'],
                    wp_remote_retrieve_body($response),
                    (string) wp_remote_retrieve_header($response, 'x-robots-tag'),
                    (string) wp_remote_retrieve_header($response, 'cf-mitigated')
                );
        }
        return $results;
    }

    private static function failed()
    {
        return array('status' => null, 'url' => null, 'body' => '', 'robots_header' => '', 'blocked' => false, 'reason' => 'Request failed or timed out');
    }

    private static function page($status, $url, $body, $robots_header, $challenge_header)
    {
        $policy = Notra_Policy::crawl();
        $challenged = $challenge_header === 'challenge';
        foreach ($policy['challengeMarkers'] as $marker) {
            $challenged = $challenged || strpos((string) $body, $marker) !== false;
        }
        $blocked_status = in_array((int) $status, $policy['blockStatuses'], true);
        return array(
            'status' => (int) $status,
            'url' => $url,
            'body' => (string) $body,
            'robots_header' => $robots_header,
            'blocked' => $blocked_status || $challenged,
            'reason' => $challenged ? 'Bot challenge page' : ($blocked_status ? 'HTTP ' . $status : null),
        );
    }

    private static function sample_pages()
    {
        $samples = array();
        $products = wc_get_products(array('status' => 'publish', 'visibility' => 'visible', 'limit' => 1));
        if (count($products) > 0) {
            $samples[] = array('label' => 'Product page', 'url' => get_permalink($products[0]->get_id()), 'expect_text' => $products[0]->get_name(), 'expect_schema' => 'Product');
        }
        $posts = get_posts(array('post_type' => 'post', 'post_status' => 'publish', 'numberposts' => 1));
        if (count($posts) > 0) {
            $samples[] = array('label' => 'Blog post', 'url' => get_permalink($posts[0]), 'expect_text' => get_the_title($posts[0]), 'expect_schema' => null);
        }
        return $samples;
    }

    public static function start()
    {
        $base = untrailingslashit(home_url());
        $samples = self::sample_pages();

        $requests = array(
            'robots' => array('url' => $base . '/robots.txt', 'user_agent' => self::BROWSER_USER_AGENT),
            'home' => array('url' => $base . '/', 'user_agent' => self::BROWSER_USER_AGENT),
            'llms' => array('url' => $base . '/llms.txt', 'user_agent' => self::BROWSER_USER_AGENT),
        );
        foreach ($samples as $index => $sample) {
            $requests['sample_' . $index] = array('url' => $sample['url'], 'user_agent' => self::BROWSER_USER_AGENT);
        }
        foreach (Notra_Agents::agents() as $agent) {
            if (!empty($agent['userAgent'])) {
                $requests['agent_' . $agent['token']] = array('url' => $base . '/', 'user_agent' => $agent['userAgent']);
            }
        }
        return array('base' => $base, 'samples' => $samples, 'pending' => $requests, 'pages' => array());
    }

    public static function advance(array $state)
    {
        $batch = array_splice($state['pending'], 0, self::BATCH_SIZE);
        foreach (self::fetch_many($batch) as $key => $page) {
            $body = $page['body'];
            if ($key === 'robots') {
                $robots = Notra_Robots::parse($page['status'] === 200 ? $body : '');
                $page['robots'] = $robots;
                $state['pending']['sitemap'] = array(
                    'url' => $robots['sitemaps'][0] ?? $state['base'] . '/wp-sitemap.xml',
                    'user_agent' => self::BROWSER_USER_AGENT,
                );
            } elseif ($key === 'llms') {
                $page['markdown'] = strpos(ltrim($body), '#') === 0;
            } elseif ($key === 'sitemap') {
                $page['xml'] = (bool) preg_match('/<(?:sitemapindex|urlset)\b/i', $body);
            } elseif ($key === 'home' || strpos($key, 'sample_') === 0) {
                $page['noindex'] = Notra_Html::has_noindex($body, $page['robots_header']);
                if ($key !== 'home') {
                    $sample = $state['samples'][substr($key, 7)];
                    $text = $sample['expect_text'];
                    $page['visible'] = strpos($body, esc_html($text)) !== false || strpos($body, $text) !== false;
                    $page['types'] = $sample['expect_schema'] ? Notra_Html::json_ld_types($body) : array();
                }
            }
            unset($page['body'], $page['url'], $page['robots_header']);
            $state['pages'][$key] = $page;
        }
        return $state;
    }

    public static function report(array $state)
    {
        $base = $state['base'];
        $samples = $state['samples'];
        $pages = $state['pages'];
        $robots_ok = $pages['robots']['status'] === 200;
        $robots_known = $robots_ok || in_array($pages['robots']['status'], array(404, 410), true);
        $robots = $pages['robots']['robots'];
        $sitemap_url = $robots['sitemaps'][0] ?? $base . '/wp-sitemap.xml';
        $sitemap = $pages['sitemap'];

        $paths = array('/');
        foreach ($samples as $sample) {
            $paths[] = (string) wp_parse_url($sample['url'], PHP_URL_PATH);
        }

        $agents = array();
        foreach (Notra_Agents::agents() as $agent) {
            $denied = null;
            foreach ($paths as $path) {
                $verdict = Notra_Robots::evaluate($robots, $agent['token'], $path);
                if (!$verdict['allowed']) {
                    $denied = $verdict;
                    break;
                }
            }
            $live = isset($pages['agent_' . $agent['token']]) ? $pages['agent_' . $agent['token']] : null;
            $blocked = $denied !== null || ($live !== null && $live['blocked']);
            $unknown = !$robots_known || ($live !== null && $live['status'] !== 200);
            $agents[] = array(
                'token' => $agent['token'],
                'operator' => $agent['operator'],
                'purpose' => $agent['purpose'],
                'robots_allowed' => $robots_known ? $denied === null : null,
                'robots_rule' => $denied !== null && $denied['rule'] !== null ? 'Disallow: ' . $denied['rule']['path'] . ' (User-agent: ' . $denied['agent'] . ')' : null,
                'live_status' => $live !== null ? $live['status'] : null,
                'live_reason' => $live !== null ? $live['reason'] : null,
                'status' => $blocked ? ($agent['purpose'] === 'training' ? 'intentional' : 'blocked') : ($unknown ? 'unknown' : 'ok'),
            );
        }

        $sitemap_ok = $sitemap['status'] === 200 && $sitemap['xml'];
        $home = $pages['home'];
        $llms_ok = $pages['llms']['status'] === 200 && $pages['llms']['markdown'];
        $home_noindex = $home['noindex'];
        $public = (int) get_option('blog_public', 1) === 1;

        $site = array(
            array('id' => 'reachable', 'label' => 'Store is public', 'passed' => $home['status'] === 200, 'detail' => 'Homepage answered HTTP ' . ($home['status'] !== null ? $home['status'] : 'error') . '.', 'fix' => 'Make sure the homepage loads without a login or maintenance page.', 'weight' => 6),
            array('id' => 'search-visibility', 'label' => 'Search engine visibility is on', 'passed' => $public, 'detail' => $public ? 'Settings > Reading allows search engines.' : '"Discourage search engines" is checked in Settings > Reading.', 'fix' => 'Uncheck "Discourage search engines from indexing this site" in Settings > Reading.', 'weight' => 4),
            array('id' => 'robots', 'label' => 'robots.txt is reachable', 'passed' => $robots_ok, 'detail' => $robots_ok ? count($robots['groups']) . ' user-agent groups found.' : 'robots.txt answered HTTP ' . ($pages['robots']['status'] !== null ? $pages['robots']['status'] : 'error') . '.', 'fix' => 'Serve a robots.txt at the root of your domain.', 'weight' => 2),
            array('id' => 'sitemap', 'label' => 'Sitemap is reachable', 'passed' => $sitemap_ok, 'detail' => $sitemap_ok ? $sitemap_url : $sitemap_url . ' answered HTTP ' . ($sitemap['status'] ?? 'error') . '.', 'fix' => 'Enable the WordPress sitemap or your SEO plugin\'s sitemap and list it in robots.txt.', 'weight' => 2),
            array('id' => 'llms-txt', 'label' => 'llms.txt is published', 'passed' => $llms_ok, 'detail' => $llms_ok ? 'Found a Markdown llms.txt.' : 'llms.txt answered HTTP ' . ($pages['llms']['status'] !== null ? $pages['llms']['status'] : 'error') . '.', 'fix' => 'Turn on llms.txt in Notra settings, then re-save Settings > Permalinks.', 'weight' => 2),
            array('id' => 'homepage-index', 'label' => 'Homepage is indexable', 'passed' => $home['status'] === 200 && !$home_noindex, 'detail' => $home['status'] !== 200 ? 'Could not check the homepage.' : ($home_noindex ? 'The homepage sends noindex.' : 'No noindex found.'), 'fix' => 'Remove the noindex robots meta tag or X-Robots-Tag header.', 'weight' => 3),
        );

        foreach ($samples as $index => $sample) {
            $page = $pages['sample_' . $index];
            $noindex = $page['noindex'];
            $site[] = array('id' => 'sample-' . $index . '-index', 'label' => $sample['label'] . ' is indexable', 'passed' => $page['status'] === 200 && !$noindex, 'detail' => $sample['url'], 'fix' => 'Make sure the page returns 200 and doesn\'t send noindex.', 'weight' => 2);
            $visible = $page['status'] === 200 && $page['visible'];
            $site[] = array('id' => 'sample-' . $index . '-html', 'label' => $sample['label'] . ' content is in the HTML', 'passed' => $visible, 'detail' => $visible ? 'Content is server rendered.' : 'Could not find the title in the response.', 'fix' => 'Most AI crawlers don\'t run JavaScript. Render the content on the server.', 'weight' => 3);
            if ($sample['expect_schema'] !== null) {
                $types = $page['types'];
                $found = $page['status'] === 200 && in_array($sample['expect_schema'], $types, true);
                $site[] = array('id' => 'sample-' . $index . '-schema', 'label' => $sample['label'] . ' has ' . $sample['expect_schema'] . ' schema', 'passed' => $found, 'detail' => count($types) > 0 ? 'JSON-LD types: ' . implode(', ', $types) : 'No JSON-LD found.', 'fix' => 'WooCommerce outputs Product schema by default. Check that a theme or plugin hasn\'t removed it.', 'weight' => 2);
            }
        }

        $scored = array_filter($agents, function ($agent) {
            return $agent['purpose'] !== 'training';
        });
        $total = count($scored) * 2;
        $passed = count(array_filter($scored, function ($agent) {
            return $agent['status'] === 'ok';
        })) * 2;
        foreach ($site as $check) {
            $total += $check['weight'];
            $passed += $check['passed'] ? $check['weight'] : 0;
        }

        return array(
            'checked_at' => gmdate('c'),
            'base_url' => $base,
            'score' => $total === 0 ? 100 : (int) round($passed / $total * 100),
            'agents' => $agents,
            'site' => $site,
        );
    }
}
