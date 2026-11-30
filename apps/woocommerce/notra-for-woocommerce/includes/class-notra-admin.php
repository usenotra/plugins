<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Admin
{
    const SLUG = 'notra';
    const CAPABILITY = 'manage_woocommerce';
    const NOTICE_KEY = 'notra_wc_notice_';
    const ACTIONS = array('run_crawl', 'run_products', 'run_blog', 'refresh_revenue', 'save_key', 'select_project', 'disconnect', 'toggle_llms', 'add_prompts', 'prompt_action', 'run_scan', 'add_competitor', 'remove_competitor', 'suggest_competitors');
    const VISIBILITY_CACHE_KEY = 'notra_wc_visibility';
    const ENGINES_CACHE_KEY = 'notra_wc_engines';
    const SUGGESTIONS_KEY = 'notra_wc_competitor_suggestions_';
    const PROMPT_MIN_LENGTH = 8;
    const PROMPT_MAX_LENGTH = 300;
    const ANSWER_PAGES = 5;

    public static function register()
    {
        add_action('admin_menu', array(__CLASS__, 'menu'), 60);
        foreach (self::ACTIONS as $action) {
            add_action('admin_post_notra_' . $action, array(__CLASS__, 'handle_' . $action));
        }
        add_filter('plugin_action_links_' . plugin_basename(NOTRA_WC_FILE), array(__CLASS__, 'action_links'));
    }

    public static function menu()
    {
        add_submenu_page('woocommerce', 'Notra', 'Notra', self::CAPABILITY, self::SLUG, array(__CLASS__, 'render'));
    }

    public static function action_links($links)
    {
        array_unshift($links, '<a href="' . esc_url(self::url('settings')) . '">' . esc_html__('Settings', 'notra-for-woocommerce') . '</a>');
        return $links;
    }

    private static function url($tab = 'overview')
    {
        return admin_url('admin.php?page=' . self::SLUG . '&tab=' . $tab);
    }

    private static function guard($action)
    {
        if (!current_user_can(self::CAPABILITY)) {
            wp_die(esc_html__('You are not allowed to do this.', 'notra-for-woocommerce'), 403);
        }
        check_admin_referer('notra_' . $action);
    }

    private static function done($tab, $message, $type = 'success')
    {
        set_transient(self::NOTICE_KEY . get_current_user_id(), array('message' => $message, 'type' => $type), 60);
        wp_safe_redirect(self::url($tab));
        exit;
    }

    /**
     * Like esc_attr, but also encodes text that already looks like an entity, so a brand named "A&amp;B" posts back as
     * typed and can still be removed.
     */
    private static function exact_attr($value)
    {
        return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8', true);
    }

    private static function form($action, $label, $primary = true, array $fields = array(), $confirm = '')
    {
        $ask = $confirm !== '' ? 'if(!confirm(this.dataset.confirm))return false;' : '';
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" style="display:inline-block;margin-right:8px" data-confirm="' . self::exact_attr($confirm) . '" onsubmit="' . $ask . 'this.querySelector(\'[type=submit]\').disabled=true;this.querySelector(\'.spinner\').classList.add(\'is-active\')">';
        echo '<input type="hidden" name="action" value="notra_' . esc_attr($action) . '">';
        wp_nonce_field('notra_' . $action);
        foreach ($fields as $name => $value) {
            echo '<input type="hidden" name="' . esc_attr($name) . '" value="' . self::exact_attr($value) . '">';
        }
        submit_button($label, is_string($primary) ? $primary : ($primary ? 'primary' : 'secondary'), 'submit', false);
        echo '<span class="spinner" style="float:none;margin-top:0"></span></form>';
    }

    public static function handle_run_crawl()
    {
        self::guard('run_crawl');
        $report = Notra_Crawl::run();
        Notra_Options::save_report('crawl', $report);
        self::done('crawl', sprintf(__('Crawl check finished: %d / 100.', 'notra-for-woocommerce'), $report['score']));
    }

    public static function handle_run_products()
    {
        self::guard('run_products');
        $report = Notra_Readiness::run_products();
        Notra_Options::save_report('products', $report);
        self::done('products', sprintf(__('Scanned %d products.', 'notra-for-woocommerce'), $report['total']));
    }

    public static function handle_run_blog()
    {
        self::guard('run_blog');
        $report = Notra_Readiness::run_posts();
        Notra_Options::save_report('blog', $report);
        self::done('blog', sprintf(__('Scanned %d posts.', 'notra-for-woocommerce'), $report['total']));
    }

    public static function handle_refresh_revenue()
    {
        self::guard('refresh_revenue');
        $summary = Notra_Attribution::summary(true);
        self::done('revenue', sprintf(_n('Checked %1$d order and found %2$d from AI assistants.', 'Checked %1$d orders and found %2$d from AI assistants.', $summary['checked'], 'notra-for-woocommerce'), $summary['checked'], $summary['orders']));
    }

    public static function handle_save_key()
    {
        self::guard('save_key');
        $key = isset($_POST['api_key']) ? trim(sanitize_text_field(wp_unslash($_POST['api_key']))) : '';
        $organization = isset($_POST['organization_id']) ? trim(sanitize_text_field(wp_unslash($_POST['organization_id']))) : '';
        if ($key === '') {
            self::done('settings', __('Paste an API key first.', 'notra-for-woocommerce'), 'error');
        }
        $result = (new Notra_Api($key, $organization))->list_projects();
        if (is_wp_error($result)) {
            self::done('settings', $result->get_error_message(), 'error');
        }
        Notra_Options::disconnect();
        Notra_Options::set_secret('api_key', $key);
        Notra_Options::update(array(
            'organization_id' => $organization !== '' ? $organization : (string) $result['organization']['id'],
            'organization_name' => (string) $result['organization']['name'],
        ));
        self::done('settings', __('Connected. Now pick the project for this store.', 'notra-for-woocommerce'));
    }

    public static function handle_select_project()
    {
        self::guard('select_project');
        $api = Notra_Api::from_settings();
        if ($api === null) {
            self::done('settings', __('Connect a Notra API key first.', 'notra-for-woocommerce'), 'error');
        }
        $project_id = isset($_POST['project_id']) ? sanitize_text_field(wp_unslash($_POST['project_id'])) : '';
        if ($project_id === 'new') {
            $created = $api->create_project(get_bloginfo('name'));
            if (is_wp_error($created)) {
                self::done('settings', $created->get_error_message(), 'error');
            }
            $project = $created['project'];
        } else {
            $list = $api->list_projects();
            if (is_wp_error($list)) {
                self::done('settings', $list->get_error_message(), 'error');
            }
            $matches = array_values(array_filter($list['projects'], function ($candidate) use ($project_id) {
                return $candidate['id'] === $project_id;
            }));
            if (count($matches) === 0) {
                self::done('settings', __('That project no longer exists in Notra.', 'notra-for-woocommerce'), 'error');
            }
            $project = $matches[0];
        }

        $host = (string) wp_parse_url(home_url(), PHP_URL_HOST);
        $domains = $api->add_tracked_domains($project['id'], array($host));
        $ingest = $api->issue_ingest_token($project['id']);
        if (is_wp_error($ingest)) {
            self::done('settings', $ingest->get_error_message(), 'error');
        }

        Notra_Options::set_secret('tracking_token', (string) $ingest['token']);
        Notra_Options::update(array(
            'project_id' => $project['id'],
            'project_name' => $project['name'],
            'web_key' => isset($ingest['webKey']) ? (string) $ingest['webKey'] : '',
            'script_url' => isset($ingest['webScript']['url']) ? (string) $ingest['webScript']['url'] : '',
            'collect_url' => isset($ingest['webScript']['collectUrl']) ? (string) $ingest['webScript']['collectUrl'] : Notra_Tracker::collect_url(),
        ));

        $note = $domains === 'missing-settings' ? ' ' . __('Finish the project setup in Notra so your domain can be added.', 'notra-for-woocommerce') : '';
        self::done('settings', sprintf(__('Tracking %s.', 'notra-for-woocommerce'), $project['name']) . $note);
    }

    public static function handle_disconnect()
    {
        self::guard('disconnect');
        Notra_Options::disconnect();
        self::done('settings', __('Disconnected from Notra.', 'notra-for-woocommerce'));
    }

    public static function handle_toggle_llms()
    {
        self::guard('toggle_llms');
        $enabled = !Notra_Options::get('llms_enabled');
        Notra_Options::update(array('llms_enabled' => $enabled));
        Notra_Llms::flush_cache();
        flush_rewrite_rules();
        self::done('settings', $enabled ? __('llms.txt is live.', 'notra-for-woocommerce') : __('llms.txt is turned off.', 'notra-for-woocommerce'));
    }

    /**
     * The API client and project for the GEO actions, or a redirect back with an error.
     */
    private static function geo_context()
    {
        $api = Notra_Api::from_settings();
        $project_id = (string) Notra_Options::get('project_id');
        if ($api === null || $project_id === '') {
            self::done('settings', __('Connect Notra and pick a project first.', 'notra-for-woocommerce'), 'error');
        }
        return array($api, $project_id);
    }

    private static function geo_done($result, $message)
    {
        delete_transient(self::VISIBILITY_CACHE_KEY);
        if (is_wp_error($result)) {
            self::done('visibility', $result->get_error_message(), 'error');
        }
        self::done('visibility', $message);
    }

    /**
     * Prompts and brand names go to Notra as typed, so `<` or `%` in them survive. Everything is escaped on output.
     */
    private static function posted($name, $multiline = false)
    {
        $value = isset($_POST[$name]) && is_string($_POST[$name]) ? wp_check_invalid_utf8(wp_unslash($_POST[$name])) : '';
        $value = (string) preg_replace($multiline ? '/[\x00-\x09\x0B\x0C\x0E-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/', '', $value);
        return trim($value);
    }

    public static function handle_add_prompts()
    {
        self::guard('add_prompts');
        list($api, $project_id) = self::geo_context();
        $text = self::posted('prompts', true);
        $rows = array();
        foreach (preg_split('/\R/', $text) as $line) {
            if (trim($line) !== '') {
                $rows[] = array('prompt' => trim($line));
            }
        }
        if (count($rows) === 0) {
            self::done('visibility', __('Type a question shoppers ask an AI assistant.', 'notra-for-woocommerce'), 'error');
        }
        foreach ($rows as $row) {
            $length = function_exists('mb_strlen') ? mb_strlen($row['prompt']) : strlen($row['prompt']);
            if ($length < self::PROMPT_MIN_LENGTH || $length > self::PROMPT_MAX_LENGTH) {
                self::done('visibility', sprintf(__('Each prompt needs %1$d to %2$d characters. Check "%3$s".', 'notra-for-woocommerce'), self::PROMPT_MIN_LENGTH, self::PROMPT_MAX_LENGTH, wp_html_excerpt($row['prompt'], 60, '…')), 'error');
            }
        }
        $result = $api->geo('POST', $project_id, '/prompts/import', array('rows' => $rows));
        if (is_wp_error($result)) {
            self::geo_done($result, '');
        }
        $message = sprintf(_n('Added %d prompt.', 'Added %d prompts.', (int) $result['imported'], 'notra-for-woocommerce'), (int) $result['imported']);
        if ((int) $result['skipped'] > 0) {
            $message .= ' ' . sprintf(_n('%d was already tracked.', '%d were already tracked.', (int) $result['skipped'], 'notra-for-woocommerce'), (int) $result['skipped']);
        }
        self::geo_done($result, $message . ' ' . __('Run a scan to see the answers.', 'notra-for-woocommerce'));
    }

    public static function handle_prompt_action()
    {
        self::guard('prompt_action');
        list($api, $project_id) = self::geo_context();
        $id = rawurlencode(self::posted('id'));
        switch (self::posted('op')) {
            case 'pause':
            case 'resume':
                $resume = self::posted('op') === 'resume';
                $result = $api->geo('PATCH', $project_id, '/prompts/' . $id, array('enabled' => $resume));
                self::geo_done($result, $resume ? __('Prompt is tracked again.', 'notra-for-woocommerce') : __('Prompt paused. Scans skip it until you resume it.', 'notra-for-woocommerce'));
                break;
            case 'delete':
                self::geo_done($api->geo('DELETE', $project_id, '/prompts/' . $id), __('Prompt removed.', 'notra-for-woocommerce'));
                break;
            case 'accept':
                self::geo_done($api->geo('POST', $project_id, '/prompts/suggestions/' . $id . '/accept'), __('Suggestion added to your prompts.', 'notra-for-woocommerce'));
                break;
            case 'dismiss':
                self::geo_done($api->geo('POST', $project_id, '/prompts/suggestions/' . $id . '/dismiss'), __('Suggestion dismissed.', 'notra-for-woocommerce'));
                break;
        }
        self::done('visibility', __('Unknown action.', 'notra-for-woocommerce'), 'error');
    }

    public static function handle_run_scan()
    {
        self::guard('run_scan');
        list($api, $project_id) = self::geo_context();
        $result = $api->geo('POST', $project_id, '/scans', (object) array());
        $error = is_wp_error($result) ? $result->get_error_data() : null;
        if (is_array($error) && $error['status'] === 409) {
            $result = new WP_Error('notra_scan_running', __('A scan is already running. Its answers show up here as they arrive.', 'notra-for-woocommerce'));
        }
        self::geo_done($result, __('Scan started. Answers arrive over the next few minutes.', 'notra-for-woocommerce'));
    }

    public static function handle_add_competitor()
    {
        self::guard('add_competitor');
        list($api, $project_id) = self::geo_context();
        $name = self::posted('name');
        $domain = strtolower(self::posted('domain'));
        $host = wp_parse_url(strpos($domain, '://') === false ? 'https://' . $domain : $domain, PHP_URL_HOST);
        if ($name === '') {
            self::done('visibility', __('Enter the competitor\'s name.', 'notra-for-woocommerce'), 'error');
        }
        $body = array('name' => $name, 'domain' => is_string($host) && $host !== '' ? preg_replace('/^www\./', '', $host) : null);
        self::geo_done($api->geo('PUT', $project_id, '/competitors', $body), sprintf(__('Tracking %s in AI answers.', 'notra-for-woocommerce'), $name));
    }

    public static function handle_remove_competitor()
    {
        self::guard('remove_competitor');
        list($api, $project_id) = self::geo_context();
        $name = self::posted('name');
        self::geo_done($api->geo('DELETE', $project_id, '/competitors/' . rawurlencode($name)), sprintf(__('Stopped tracking %s.', 'notra-for-woocommerce'), $name));
    }

    public static function handle_suggest_competitors()
    {
        self::guard('suggest_competitors');
        list($api, $project_id) = self::geo_context();
        $host = (string) wp_parse_url(home_url(), PHP_URL_HOST);
        $result = $api->geo('GET', $project_id, '/competitors/suggestions?domain=' . rawurlencode($host));
        if (is_wp_error($result)) {
            self::done('visibility', $result->get_error_message(), 'error');
        }
        set_transient(self::SUGGESTIONS_KEY . get_current_user_id(), $result['competitors'], HOUR_IN_SECONDS);
        self::done('visibility', count($result['competitors']) > 0 ? __('Here are competitors Notra found for your store.', 'notra-for-woocommerce') : __('Notra found no competitors for your store. Add them by name instead.', 'notra-for-woocommerce'));
    }

    private static function badge($score)
    {
        if ($score === null) {
            return '<span class="notra-badge">' . esc_html__('Not run', 'notra-for-woocommerce') . '</span>';
        }
        $tone = $score >= 80 ? 'good' : ($score >= 50 ? 'warn' : 'bad');
        return '<span class="notra-badge notra-' . $tone . '">' . esc_html($score . ' / 100') . '</span>';
    }

    private static function money($amount, $currency)
    {
        return wp_strip_all_tags(wc_price($amount, array('currency' => $currency, 'decimals' => 0)));
    }

    public static function render()
    {
        $tab = isset($_GET['tab']) ? sanitize_key(wp_unslash($_GET['tab'])) : 'overview';
        $tabs = array(
            'overview' => __('Overview', 'notra-for-woocommerce'),
            'visibility' => __('AI visibility', 'notra-for-woocommerce'),
            'crawl' => __('AI crawlability', 'notra-for-woocommerce'),
            'products' => __('Product readiness', 'notra-for-woocommerce'),
            'blog' => __('Blog readiness', 'notra-for-woocommerce'),
            'revenue' => __('AI revenue', 'notra-for-woocommerce'),
            'settings' => __('Settings', 'notra-for-woocommerce'),
        );
        if (!isset($tabs[$tab])) {
            $tab = 'overview';
        }

        echo '<div class="wrap"><h1>Notra</h1>';
        echo '<style>.notra-badge{display:inline-block;padding:2px 8px;border-radius:10px;background:#f0f0f1;font-weight:600}.notra-good{background:#d1f2dc;color:#0a5c2b}.notra-warn{background:#fcf0c9;color:#6b4e00}.notra-bad{background:#fbdcdc;color:#8a1f1f}.notra-cards{display:flex;gap:12px;flex-wrap:wrap;margin:12px 0}.notra-card{background:#fff;border:1px solid #dcdcde;border-radius:4px;padding:12px 16px;min-width:180px}.notra-card strong{display:block;font-size:22px;margin-top:4px}.notra-answers{display:flex;gap:4px;flex-wrap:wrap}.notra-answers .notra-badge{font-weight:400}.notra-muted{color:#646970}.notra-row-actions form{margin-right:4px!important}.notra-row-actions .spinner{display:none}.notra-row-actions .spinner.is-active{display:inline-block}</style>';

        $notice = get_transient(self::NOTICE_KEY . get_current_user_id());
        if (is_array($notice)) {
            delete_transient(self::NOTICE_KEY . get_current_user_id());
            echo '<div class="notice notice-' . esc_attr($notice['type']) . ' is-dismissible"><p>' . esc_html($notice['message']) . '</p></div>';
        }

        echo '<nav class="nav-tab-wrapper">';
        foreach ($tabs as $key => $label) {
            echo '<a class="nav-tab' . ($key === $tab ? ' nav-tab-active' : '') . '" href="' . esc_url(self::url($key)) . '">' . esc_html($label) . '</a>';
        }
        echo '</nav>';

        call_user_func(array(__CLASS__, 'render_' . $tab));
        echo '</div>';
    }

    public static function render_overview()
    {
        $reports = array(
            'crawl' => array(__('Can AI crawl your store?', 'notra-for-woocommerce'), Notra_Options::report('crawl')),
            'products' => array(__('Product readiness', 'notra-for-woocommerce'), Notra_Options::report('products')),
            'blog' => array(__('Blog readiness', 'notra-for-woocommerce'), Notra_Options::report('blog')),
        );
        echo '<h2>' . esc_html__('Readiness', 'notra-for-woocommerce') . '</h2><table class="widefat striped" style="max-width:640px"><tbody>';
        foreach ($reports as $tab => $entry) {
            $score = $entry[1] ? (int) $entry[1]['report']['score'] : null;
            echo '<tr><td><a href="' . esc_url(self::url($tab)) . '">' . esc_html($entry[0]) . '</a></td><td>' . self::badge($score) . '</td></tr>';
        }
        echo '</tbody></table>';

        $api = Notra_Api::from_settings();
        $project_id = (string) Notra_Options::get('project_id');
        if ($api === null || $project_id === '') {
            echo '<div class="notice notice-info inline" style="margin-top:16px"><p>' . esc_html__('The checks above work without an account. Connect Notra to track AI crawlers, visits from assistants and how often ChatGPT, Claude, Gemini and Perplexity recommend your store.', 'notra-for-woocommerce') . ' <a href="' . esc_url(self::url('settings')) . '">' . esc_html__('Connect Notra', 'notra-for-woocommerce') . '</a></p></div>';
        } else {
            $traffic = $api->traffic_overview($project_id, (string) wp_parse_url(home_url(), PHP_URL_HOST));
            $visibility = $api->visibility_overview($project_id);
            if (is_wp_error($traffic)) {
                echo '<div class="notice notice-warning inline"><p>' . esc_html($traffic->get_error_message()) . '</p></div>';
            } else {
                echo '<h2>' . esc_html__('AI traffic, last 30 days', 'notra-for-woocommerce') . '</h2><div class="notra-cards">';
                foreach (array('crawler' => __('AI crawler requests', 'notra-for-woocommerce'), 'cited' => __('Read live for answers', 'notra-for-woocommerce'), 'aiReferral' => __('Visits from assistants', 'notra-for-woocommerce')) as $key => $label) {
                    echo '<div class="notra-card">' . esc_html($label) . '<strong>' . esc_html(number_format_i18n((int) $traffic['totals'][$key])) . '</strong></div>';
                }
                echo '</div>';
            }
            if (!is_wp_error($visibility) && count($visibility['engines']) > 0) {
                echo '<h2>' . esc_html__('AI visibility, last 30 days', 'notra-for-woocommerce') . '</h2><table class="widefat striped" style="max-width:640px"><thead><tr><th>' . esc_html__('Engine', 'notra-for-woocommerce') . '</th><th>' . esc_html__('Mentioned', 'notra-for-woocommerce') . '</th><th>' . esc_html__('Cited your site', 'notra-for-woocommerce') . '</th></tr></thead><tbody>';
                $labels = self::engine_labels($api, $project_id);
                foreach ($visibility['engines'] as $engine) {
                    echo '<tr><td>' . esc_html(isset($labels[$engine['engine']]) ? $labels[$engine['engine']] : $engine['engine']) . '</td><td>' . esc_html(round($engine['mentionRate'] * 100) . '%') . '</td><td>' . esc_html(number_format_i18n((int) $engine['citations'])) . '</td></tr>';
                }
                echo '</tbody></table>';
            }
            echo '<p><a href="' . esc_url(self::url('visibility')) . '">' . esc_html__('Manage prompts, competitors and scans', 'notra-for-woocommerce') . '</a></p>';
        }

        $summary = Notra_Attribution::summary();
        echo '<h2>' . esc_html__('Orders from AI assistants, last 30 days', 'notra-for-woocommerce') . '</h2>';
        if (count($summary['sources']) === 0) {
            echo '<p>' . esc_html__('None matched yet.', 'notra-for-woocommerce') . '</p>';
        } else {
            echo '<div class="notra-cards">';
            foreach (array_slice($summary['sources'], 0, 4) as $row) {
                echo '<div class="notra-card">' . esc_html(sprintf(_n('%1$s, %2$d order', '%1$s, %2$d orders', $row['orders'], 'notra-for-woocommerce'), $row['source'], $row['orders'])) . '<strong>' . esc_html(self::money($row['revenue'], $row['currency'])) . '</strong></div>';
            }
            echo '</div>';
        }
    }

    private static function engine_labels(Notra_Api $api, $project_id)
    {
        $labels = get_transient(self::ENGINES_CACHE_KEY);
        if (!is_array($labels)) {
            $result = $api->geo('GET', $project_id, '/engines');
            if (is_wp_error($result)) {
                return array();
            }
            $labels = array();
            foreach ($result['engines'] as $engine) {
                $labels[$engine['id']] = $engine['label'];
            }
            set_transient(self::ENGINES_CACHE_KEY, $labels, 12 * HOUR_IN_SECONDS);
        }
        return $labels;
    }

    /**
     * Everything the AI visibility tab shows, cached for a minute so moving between tabs stays fast.
     */
    private static function visibility_report(Notra_Api $api, $project_id)
    {
        $cached = get_transient(self::VISIBILITY_CACHE_KEY);
        if (is_array($cached) && $cached['project_id'] === $project_id) {
            return $cached['report'];
        }
        $days = '?days=' . Notra_Api::REPORT_DAYS;
        $report = array();
        foreach (array(
            'prompts' => '/prompts',
            'suggestions' => '/prompts/suggestions',
            'scans' => '/scans?limit=1',
            'overview' => '/visibility/overview' . $days,
            'competitors' => '/competitors',
            'share' => '/visibility/competitor-share' . $days,
        ) as $key => $path) {
            $report[$key] = $api->geo('GET', $project_id, $path);
            if (is_wp_error($report['prompts'])) {
                return $report;
            }
        }
        $report['results'] = self::latest_answers($api, $project_id);
        $running = !is_wp_error($report['scans']) && isset($report['scans']['scans'][0]) && $report['scans']['scans'][0]['status'] === 'running';
        if (!$running && count(array_filter($report, 'is_wp_error')) === 0) {
            set_transient(self::VISIBILITY_CACHE_KEY, array('project_id' => $project_id, 'report' => $report), MINUTE_IN_SECONDS);
        }
        return $report;
    }

    /**
     * The latest answer per prompt and engine. The API pages them, so a project with many prompts needs several pages.
     */
    private static function latest_answers(Notra_Api $api, $project_id)
    {
        $answers = array();
        $cursor = null;
        for ($page = 0; $page < self::ANSWER_PAGES; $page++) {
            $result = $api->geo('GET', $project_id, '/visibility/prompt-results/summaries?limit=100' . ($cursor !== null ? '&cursor=' . rawurlencode($cursor) : ''));
            if (is_wp_error($result)) {
                return $page === 0 ? $result : array('results' => $answers);
            }
            $answers = array_merge($answers, $result['results']);
            $cursor = $result['nextCursor'];
            if ($cursor === null) {
                break;
            }
        }
        return array('results' => $answers);
    }

    private static function section_error($result)
    {
        if (is_wp_error($result)) {
            echo '<div class="notice notice-warning inline"><p>' . esc_html($result->get_error_message()) . '</p></div>';
            return true;
        }
        return false;
    }

    private static function ago($iso)
    {
        return sprintf(__('%s ago', 'notra-for-woocommerce'), human_time_diff((int) strtotime($iso)));
    }

    public static function render_visibility()
    {
        $api = Notra_Api::from_settings();
        $project_id = (string) Notra_Options::get('project_id');
        if ($api === null || $project_id === '') {
            echo '<div class="notice notice-info inline" style="margin-top:16px"><p>' . esc_html__('Connect Notra to choose the questions it asks ChatGPT, Gemini, Claude and other assistants, and to see whether they recommend your store.', 'notra-for-woocommerce') . ' <a href="' . esc_url(self::url('settings')) . '">' . esc_html__('Connect Notra', 'notra-for-woocommerce') . '</a></p></div>';
            return;
        }

        $report = self::visibility_report($api, $project_id);
        if (self::section_error($report['prompts'])) {
            return;
        }
        $labels = self::engine_labels($api, $project_id);
        $label = function ($engine) use ($labels) {
            return isset($labels[$engine]) ? $labels[$engine] : $engine;
        };
        $project_query = '?project=' . rawurlencode($project_id);
        $dashboard = Notra_Api::dashboard_url('/' . rawurlencode((string) $report['prompts']['organization']['slug']) . '/geo');

        echo '<p>' . esc_html__('Notra asks AI assistants the questions your shoppers ask and checks whether the answers mention your store or link to it.', 'notra-for-woocommerce') . ' <a href="' . esc_url($dashboard . $project_query) . '" target="_blank" rel="noopener">' . esc_html__('Change engines, languages and the scan schedule in Notra', 'notra-for-woocommerce') . '</a></p>';

        echo '<h2>' . esc_html__('Scans', 'notra-for-woocommerce') . '</h2>';
        $scan = !is_wp_error($report['scans']) && isset($report['scans']['scans'][0]) ? $report['scans']['scans'][0] : null;
        if (!self::section_error($report['scans'])) {
            if ($scan === null) {
                echo '<p>' . esc_html__('No scans yet. Add a few prompts, then run your first scan.', 'notra-for-woocommerce') . '</p>';
            } elseif ($scan['status'] === 'running') {
                $summary = $scan['summary'];
                $progress = $summary['plannedChecks'] !== null
                    ? sprintf(__('%1$d of %2$d answers collected.', 'notra-for-woocommerce'), $summary['completedChecks'], $summary['plannedChecks'])
                    : sprintf(_n('%d answer collected.', '%d answers collected.', $summary['completedChecks'], 'notra-for-woocommerce'), $summary['completedChecks']);
                echo '<p><span class="notra-badge notra-warn">' . esc_html__('Running', 'notra-for-woocommerce') . '</span> ' . esc_html(sprintf(__('Started %s.', 'notra-for-woocommerce'), self::ago($scan['startedAt'])) . ' ' . $progress) . ' <a href="' . esc_url(self::url('visibility')) . '">' . esc_html__('Refresh', 'notra-for-woocommerce') . '</a></p>';
            } elseif ($scan['status'] === 'failed') {
                echo '<p><span class="notra-badge notra-bad">' . esc_html__('Failed', 'notra-for-woocommerce') . '</span> ' . esc_html(sprintf(__('The last scan, %1$s, failed: %2$s', 'notra-for-woocommerce'), self::ago($scan['startedAt']), (string) $scan['errorMessage'])) . '</p>';
            } else {
                $summary = $scan['summary'];
                echo '<p><span class="notra-badge notra-good">' . esc_html__('Done', 'notra-for-woocommerce') . '</span> ' . esc_html(sprintf(__('Last scan finished %1$s. %2$d of %3$d answers mentioned your store.', 'notra-for-woocommerce'), self::ago((string) $scan['finishedAt']), $summary['mentionCount'], $summary['completedChecks'])) . '</p>';
            }
            if ($scan === null || $scan['status'] !== 'running') {
                self::form('run_scan', __('Run scan now', 'notra-for-woocommerce'), true);
                echo '<p class="description">' . esc_html__('A scan asks every tracked prompt on every engine your project uses, and uses AI credits from your Notra plan.', 'notra-for-woocommerce') . '</p>';
            }
        }

        $engines = is_wp_error($report['overview']) ? array() : $report['overview']['engines'];
        if (count($engines) > 0) {
            echo '<h2>' . esc_html__('By assistant, last 30 days', 'notra-for-woocommerce') . '</h2><table class="widefat striped" style="max-width:760px"><thead><tr><th>' . esc_html__('Assistant', 'notra-for-woocommerce') . '</th><th>' . esc_html__('Answers', 'notra-for-woocommerce') . '</th><th>' . esc_html__('Mentioned you', 'notra-for-woocommerce') . '</th><th>' . esc_html__('Linked to your site', 'notra-for-woocommerce') . '</th><th>' . esc_html__('Average rank', 'notra-for-woocommerce') . '</th></tr></thead><tbody>';
            foreach ($engines as $engine) {
                echo '<tr><td>' . esc_html($label($engine['engine'])) . '</td><td>' . esc_html(number_format_i18n((int) $engine['checks'])) . '</td><td>' . esc_html(round($engine['mentionRate'] * 100) . '%') . '</td><td>' . esc_html(number_format_i18n((int) $engine['citations'])) . '</td><td>' . esc_html($engine['avgPosition'] === null ? '–' : '#' . $engine['avgPosition']) . '</td></tr>';
            }
            echo '</tbody></table>';
        }

        self::render_prompts($report, $label, $dashboard . '/prompts' . $project_query);
        self::render_competitors($report, $engines);
    }

    private static function render_prompts(array $report, $label, $prompts_url)
    {
        $prompts = $report['prompts']['prompts'];
        $answers = array();
        foreach (is_wp_error($report['results']) ? array() : $report['results']['results'] as $result) {
            $answers[$result['promptId']][] = $result;
        }

        echo '<h2>' . esc_html(sprintf(__('Prompts (%d)', 'notra-for-woocommerce'), count($prompts))) . '</h2>';
        self::section_error($report['results']);
        if (count($prompts) > 0) {
            echo '<table class="widefat striped"><thead><tr><th style="width:40%">' . esc_html__('Prompt', 'notra-for-woocommerce') . '</th><th>' . esc_html__('Latest answers', 'notra-for-woocommerce') . '</th><th style="width:210px"></th></tr></thead><tbody>';
            foreach ($prompts as $prompt) {
                echo '<tr><td>' . esc_html($prompt['prompt']);
                if ($prompt['source'] === 'auto') {
                    echo '<br><span class="notra-muted">' . esc_html__('Added by Notra from your brand', 'notra-for-woocommerce') . '</span>';
                }
                echo '</td><td>';
                if (!$prompt['enabled']) {
                    echo '<span class="notra-badge">' . esc_html__('Paused', 'notra-for-woocommerce') . '</span> ';
                }
                if (!isset($answers[$prompt['id']])) {
                    echo '<span class="notra-muted">' . esc_html__('Not asked yet', 'notra-for-woocommerce') . '</span>';
                } else {
                    echo '<div class="notra-answers">';
                    foreach ($answers[$prompt['id']] as $answer) {
                        $text = $answer['mentioned']
                            ? ($answer['position'] !== null ? sprintf(__('%1$s: #%2$d', 'notra-for-woocommerce'), $label($answer['engine']), $answer['position']) : sprintf(__('%s: mentioned', 'notra-for-woocommerce'), $label($answer['engine'])))
                            : sprintf(__('%s: not mentioned', 'notra-for-woocommerce'), $label($answer['engine']));
                        if ($answer['ownedSourceCited']) {
                            $text .= ', ' . __('linked', 'notra-for-woocommerce');
                        }
                        $title = $answer['answerExcerpt'] . (count($answer['competitors']) > 0 ? "\n\n" . sprintf(__('Also named: %s', 'notra-for-woocommerce'), implode(', ', $answer['competitors'])) : '');
                        echo '<span class="notra-badge notra-' . ($answer['mentioned'] ? 'good' : 'bad') . '" title="' . esc_attr($title) . '">' . esc_html($text) . '</span>';
                    }
                    echo '</div>';
                }
                echo '</td><td class="notra-row-actions">';
                self::form('prompt_action', $prompt['enabled'] ? __('Pause', 'notra-for-woocommerce') : __('Resume', 'notra-for-woocommerce'), 'secondary small', array('op' => $prompt['enabled'] ? 'pause' : 'resume', 'id' => $prompt['id']));
                self::form('prompt_action', __('Remove', 'notra-for-woocommerce'), 'secondary small', array('op' => 'delete', 'id' => $prompt['id']), __('Remove this prompt? Its past answers stay in Notra.', 'notra-for-woocommerce'));
                echo '</td></tr>';
            }
            echo '</tbody></table>';
            echo '<p><a href="' . esc_url($prompts_url) . '" target="_blank" rel="noopener">' . esc_html__('Read full answers and sources in Notra', 'notra-for-woocommerce') . '</a></p>';
        }

        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" style="max-width:760px"><input type="hidden" name="action" value="notra_add_prompts">';
        wp_nonce_field('notra_add_prompts');
        echo '<p><label for="notra-prompts"><strong>' . esc_html__('Add prompts', 'notra-for-woocommerce') . '</strong></label><br><span class="description">' . esc_html__('One question per line, written the way a shopper would ask an assistant.', 'notra-for-woocommerce') . '</span></p>';
        echo '<textarea id="notra-prompts" name="prompts" rows="3" class="large-text" placeholder="' . esc_attr__('What are the best merino wool socks for hiking?', 'notra-for-woocommerce') . '"></textarea>';
        submit_button(__('Add prompts', 'notra-for-woocommerce'), 'secondary', 'submit', false);
        echo '</form>';

        $suggestions = is_wp_error($report['suggestions']) ? array() : $report['suggestions']['suggestions'];
        if (count($suggestions) > 0) {
            echo '<h3>' . esc_html__('Suggested from your search queries', 'notra-for-woocommerce') . '</h3><table class="widefat striped" style="max-width:760px"><tbody>';
            foreach ($suggestions as $suggestion) {
                $clicks = array_sum(array_column($suggestion['keywords'], 'clicks'));
                echo '<tr><td>' . esc_html($suggestion['prompt']) . '<br><span class="notra-muted">' . esc_html(sprintf(_n('%d search click', '%d search clicks', $clicks, 'notra-for-woocommerce'), $clicks)) . '</span></td><td class="notra-row-actions" style="width:200px">';
                self::form('prompt_action', __('Track', 'notra-for-woocommerce'), 'primary small', array('op' => 'accept', 'id' => $suggestion['id']));
                self::form('prompt_action', __('Dismiss', 'notra-for-woocommerce'), 'secondary small', array('op' => 'dismiss', 'id' => $suggestion['id']));
                echo '</td></tr>';
            }
            echo '</tbody></table>';
        }
    }

    private static function render_competitors(array $report, array $engines)
    {
        echo '<h2>' . esc_html__('Competitors', 'notra-for-woocommerce') . '</h2>';
        if (self::section_error($report['competitors'])) {
            return;
        }
        echo '<p>' . esc_html__('Notra counts how often answers from the last 30 days name these brands, so you can compare them with your store.', 'notra-for-woocommerce') . '</p>';
        $competitors = $report['competitors']['competitors'];
        $mentions = array();
        foreach (is_wp_error($report['share']) ? array() : $report['share']['points'] as $point) {
            $mentions[strtolower($point['brand'])] = (int) $point['mentions'];
        }
        if (count($competitors) > 0) {
            echo '<table class="widefat striped" style="max-width:760px"><thead><tr><th>' . esc_html__('Brand', 'notra-for-woocommerce') . '</th><th>' . esc_html__('Website', 'notra-for-woocommerce') . '</th><th>' . esc_html__('Named in answers', 'notra-for-woocommerce') . '</th><th></th></tr></thead><tbody>';
            echo '<tr><td><strong>' . esc_html__('Your store', 'notra-for-woocommerce') . '</strong></td><td>' . esc_html((string) wp_parse_url(home_url(), PHP_URL_HOST)) . '</td><td>' . esc_html(number_format_i18n(array_sum(array_column($engines, 'mentions')))) . '</td><td></td></tr>';
            foreach ($competitors as $competitor) {
                $count = isset($mentions[strtolower($competitor['name'])]) ? $mentions[strtolower($competitor['name'])] : 0;
                echo '<tr><td>' . esc_html($competitor['name']) . '</td><td>' . esc_html((string) $competitor['domain']) . '</td><td>' . esc_html(number_format_i18n($count)) . '</td><td class="notra-row-actions" style="width:110px">';
                self::form('remove_competitor', __('Remove', 'notra-for-woocommerce'), 'secondary small', array('name' => $competitor['name']), sprintf(__('Stop tracking %s?', 'notra-for-woocommerce'), $competitor['name']));
                echo '</td></tr>';
            }
            echo '</tbody></table>';
        }

        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" style="margin-top:12px"><input type="hidden" name="action" value="notra_add_competitor">';
        wp_nonce_field('notra_add_competitor');
        echo '<label for="notra-competitor-name" class="screen-reader-text">' . esc_html__('Competitor name', 'notra-for-woocommerce') . '</label><input id="notra-competitor-name" name="name" type="text" placeholder="' . esc_attr__('Brand name', 'notra-for-woocommerce') . '" required> ';
        echo '<label for="notra-competitor-domain" class="screen-reader-text">' . esc_html__('Competitor website', 'notra-for-woocommerce') . '</label><input id="notra-competitor-domain" name="domain" type="text" placeholder="' . esc_attr__('example.com (optional)', 'notra-for-woocommerce') . '"> ';
        submit_button(__('Add competitor', 'notra-for-woocommerce'), 'secondary', 'submit', false);
        echo '</form><p>';
        self::form('suggest_competitors', __('Find competitors for me', 'notra-for-woocommerce'), 'secondary');
        echo '</p>';

        $tracked = array_map('strtolower', array_column($competitors, 'name'));
        $suggested = get_transient(self::SUGGESTIONS_KEY . get_current_user_id());
        $suggested = is_array($suggested) ? array_values(array_filter($suggested, function ($candidate) use ($tracked) {
            return !in_array(strtolower($candidate['name']), $tracked, true);
        })) : array();
        if (count($suggested) > 0) {
            echo '<table class="widefat striped" style="max-width:760px"><thead><tr><th>' . esc_html__('Suggested competitor', 'notra-for-woocommerce') . '</th><th>' . esc_html__('Website', 'notra-for-woocommerce') . '</th><th></th></tr></thead><tbody>';
            foreach ($suggested as $candidate) {
                echo '<tr><td>' . esc_html($candidate['name']) . ($candidate['description'] ? '<br><span class="notra-muted">' . esc_html($candidate['description']) . '</span>' : '') . '</td><td>' . esc_html((string) $candidate['domain']) . '</td><td class="notra-row-actions" style="width:90px">';
                self::form('add_competitor', __('Track', 'notra-for-woocommerce'), 'primary small', array('name' => $candidate['name'], 'domain' => (string) $candidate['domain']));
                echo '</td></tr>';
            }
            echo '</tbody></table>';
        }
    }

    public static function render_crawl()
    {
        $stored = Notra_Options::report('crawl');
        echo '<p>' . esc_html__('Checks your robots.txt for every major AI crawler, requests your store with their user agents, and looks for a sitemap, llms.txt, noindex tags, Product schema and content that only renders with JavaScript.', 'notra-for-woocommerce') . '</p>';
        self::form('run_crawl', $stored ? __('Check again', 'notra-for-woocommerce') : __('Run check', 'notra-for-woocommerce'));
        if (!$stored) {
            return;
        }
        $report = $stored['report'];
        echo '<p>' . self::badge((int) $report['score']) . ' ' . esc_html($report['base_url']) . '</p>';

        $purposes = array('training' => __('Model training', 'notra-for-woocommerce'), 'search' => __('AI search index', 'notra-for-woocommerce'), 'user' => __('Live answers', 'notra-for-woocommerce'));
        $statuses = array('ok' => array('good', __('Allowed', 'notra-for-woocommerce')), 'blocked' => array('bad', __('Blocked', 'notra-for-woocommerce')), 'intentional' => array('warn', __('Blocked (training)', 'notra-for-woocommerce')));
        echo '<h2>' . esc_html__('AI agents', 'notra-for-woocommerce') . '</h2><table class="widefat striped"><thead><tr><th>Agent</th><th>Used for</th><th>robots.txt</th><th>Live request</th><th>Status</th></tr></thead><tbody>';
        foreach ($report['agents'] as $agent) {
            $live = $agent['live_status'] === null && $agent['live_reason'] === null ? 'robots.txt only' : ($agent['live_reason'] !== null ? $agent['live_reason'] : 'HTTP ' . $agent['live_status']);
            $status = $statuses[$agent['status']];
            echo '<tr><td>' . esc_html($agent['token'] . ' (' . $agent['operator'] . ')') . '</td><td>' . esc_html($purposes[$agent['purpose']]) . '</td><td>' . esc_html($agent['robots_allowed'] ? 'Allowed' : (string) $agent['robots_rule']) . '</td><td>' . esc_html($live) . '</td><td><span class="notra-badge notra-' . esc_attr($status[0]) . '">' . esc_html($status[1]) . '</span></td></tr>';
        }
        echo '</tbody></table>';

        echo '<h2>' . esc_html__('Store checks', 'notra-for-woocommerce') . '</h2><table class="widefat striped"><thead><tr><th>Check</th><th>Result</th><th>Details</th></tr></thead><tbody>';
        foreach ($report['site'] as $check) {
            echo '<tr><td>' . esc_html($check['label']) . '</td><td><span class="notra-badge notra-' . ($check['passed'] ? 'good' : 'bad') . '">' . esc_html($check['passed'] ? 'Pass' : 'Fix') . '</span></td><td>' . esc_html($check['passed'] ? $check['detail'] : $check['detail'] . ' ' . $check['fix']) . '</td></tr>';
        }
        echo '</tbody></table>';
        echo '<p class="description">' . esc_html__("Live requests come from your own server with each crawler's user agent. A firewall that verifies crawler IP ranges can treat them differently from the real crawler. Training crawlers are scored separately, because blocking them doesn't hide you from AI search.", 'notra-for-woocommerce') . '</p>';
    }

    public static function render_readiness($kind, $action, $label, $intro, $item_label)
    {
        $stored = Notra_Options::report($kind);
        echo '<p>' . esc_html($intro) . '</p>';
        self::form($action, $stored ? __('Scan again', 'notra-for-woocommerce') : $label);
        if (!$stored) {
            return;
        }
        $report = $stored['report'];
        echo '<p>' . self::badge((int) $report['score']) . ' ' . esc_html(sprintf(__('%1$d %2$s checked', 'notra-for-woocommerce'), $report['total'], $item_label)) . '</p>';
        if (count($report['issues']) > 0) {
            echo '<h2>' . esc_html__('Fix these first', 'notra-for-woocommerce') . '</h2><table class="widefat striped"><thead><tr><th>Check</th><th>Failing</th><th>How to fix it</th></tr></thead><tbody>';
            foreach ($report['issues'] as $issue) {
                echo '<tr><td>' . esc_html($issue['label']) . '</td><td>' . esc_html($issue['failing']) . '</td><td>' . esc_html($issue['fix']) . '</td></tr>';
            }
            echo '</tbody></table>';
        }
        echo '<h2>' . esc_html__('Lowest scoring', 'notra-for-woocommerce') . '</h2><table class="widefat striped"><thead><tr><th>Title</th><th>Score</th><th>Missing</th></tr></thead><tbody>';
        foreach (array_slice($report['items'], 0, 50) as $item) {
            $missing = array_map(function ($check) {
                return $check['label'];
            }, array_filter($item['checks'], function ($check) {
                return !$check['passed'];
            }));
            echo '<tr><td><a href="' . esc_url($item['edit_url']) . '">' . esc_html($item['title']) . '</a></td><td>' . self::badge((int) $item['score']) . '</td><td>' . esc_html(count($missing) > 0 ? implode(', ', $missing) : 'Nothing') . '</td></tr>';
        }
        echo '</tbody></table>';
    }

    public static function render_products()
    {
        self::render_readiness('products', 'run_products', __('Scan products', 'notra-for-woocommerce'), __('Scores your published products on what AI shopping answers need: a specific description, specs, alt text, brand, category, price and GTIN. The scan changes nothing.', 'notra-for-woocommerce'), __('products', 'notra-for-woocommerce'));
    }

    public static function render_blog()
    {
        self::render_readiness('blog', 'run_blog', __('Scan blog', 'notra-for-woocommerce'), __('Checks your published posts for what gets cited in AI answers: a direct answer up top, question headings, lists, links to your products, outside sources and a named author.', 'notra-for-woocommerce'), __('posts', 'notra-for-woocommerce'));
    }

    public static function render_revenue()
    {
        $summary = Notra_Attribution::summary();
        echo '<p>' . esc_html__("Uses WooCommerce order attribution. An order counts when the visit came from an AI assistant by its referrer or a utm_source such as chatgpt.com. Many assistant apps send no referrer, so treat this as a lower bound.", 'notra-for-woocommerce') . '</p>';
        self::form('refresh_revenue', __('Refresh', 'notra-for-woocommerce'), false);
        if (count($summary['sources']) === 0) {
            echo '<p>' . esc_html__('No orders from AI assistants in the last 30 days.', 'notra-for-woocommerce') . '</p>';
            return;
        }
        echo '<h2>' . esc_html__('Last 30 days', 'notra-for-woocommerce') . '</h2><table class="widefat striped" style="max-width:640px"><thead><tr><th>Assistant</th><th>Orders</th><th>Revenue</th></tr></thead><tbody>';
        foreach ($summary['sources'] as $row) {
            echo '<tr><td>' . esc_html($row['source']) . '</td><td>' . esc_html($row['orders']) . '</td><td>' . esc_html(self::money($row['revenue'], $row['currency'])) . '</td></tr>';
        }
        echo '</tbody></table><h2>' . esc_html__('Recent AI orders', 'notra-for-woocommerce') . '</h2><table class="widefat striped" style="max-width:640px"><thead><tr><th>Order</th><th>Assistant</th><th>Total</th><th>Date</th></tr></thead><tbody>';
        foreach ($summary['recent'] as $order) {
            echo '<tr><td><a href="' . esc_url($order['edit_url']) . '">#' . esc_html($order['number']) . '</a></td><td>' . esc_html($order['source']) . '</td><td>' . esc_html(self::money($order['total'], $order['currency'])) . '</td><td>' . esc_html($order['date']) . '</td></tr>';
        }
        echo '</tbody></table>';
    }

    public static function render_settings()
    {
        echo '<h2>' . esc_html__('Notra account', 'notra-for-woocommerce') . '</h2>';
        if (!Notra_Options::is_connected()) {
            echo '<p>' . wp_kses_post(sprintf(__('Paste a Notra API key with read and write access. Create one under API Keys in the <a href="%s" target="_blank" rel="noopener">Notra dashboard</a>.', 'notra-for-woocommerce'), 'https://app.usenotra.com')) . '</p>';
            echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="notra_save_key">';
            wp_nonce_field('notra_save_key');
            echo '<table class="form-table"><tr><th><label for="notra-api-key">API key</label></th><td><input id="notra-api-key" type="password" name="api_key" class="regular-text" placeholder="ntra_..." autocomplete="off" required></td></tr>';
            echo '<tr><th><label for="notra-org">Workspace ID or slug</label></th><td><input id="notra-org" type="text" name="organization_id" class="regular-text"><p class="description">' . esc_html__('Only needed when the key belongs to more than one workspace.', 'notra-for-woocommerce') . '</p></td></tr></table>';
            submit_button(__('Connect', 'notra-for-woocommerce'));
            echo '</form>';
        } else {
            echo '<p>' . esc_html(sprintf(__('Connected to the %s workspace.', 'notra-for-woocommerce'), Notra_Options::get('organization_name'))) . '</p>';
            $api = Notra_Api::from_settings();
            $list = $api ? $api->list_projects() : null;
            $projects = is_array($list) ? $list['projects'] : array();
            $current = (string) Notra_Options::get('project_id');
            if (is_wp_error($list)) {
                echo '<div class="notice notice-error inline"><p>' . esc_html(sprintf(__("Couldn't load your Notra projects: %s", 'notra-for-woocommerce'), $list->get_error_message())) . '</p></div>';
            }
            if ($current !== '' && !in_array($current, array_column($projects, 'id'), true)) {
                array_unshift($projects, array('id' => $current, 'name' => (string) Notra_Options::get('project_name')));
            }
            echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '"><input type="hidden" name="action" value="notra_select_project">';
            wp_nonce_field('notra_select_project');
            echo '<table class="form-table"><tr><th><label for="notra-project">' . esc_html__('Project for this store', 'notra-for-woocommerce') . '</label></th><td><select id="notra-project" name="project_id">';
            $default = $current !== '' ? $current : (count($projects) > 0 ? (string) $projects[0]['id'] : 'new');
            foreach ($projects as $project) {
                echo '<option value="' . esc_attr($project['id']) . '"' . selected($default, $project['id'], false) . '>' . esc_html($project['name']) . '</option>';
            }
            echo '<option value="new"' . selected($default, 'new', false) . '>' . esc_html__('Create a new project for this store', 'notra-for-woocommerce') . '</option></select> ';
            submit_button($current !== '' ? __('Switch project', 'notra-for-woocommerce') : __('Start tracking', 'notra-for-woocommerce'), 'primary', 'submit', false);
            if (Notra_Options::is_tracking()) {
                echo '<p class="description">' . esc_html__('AI crawler requests are sent to Notra from your server, and notra.js counts visits from AI assistants. Human page views from the server are dropped by Notra.', 'notra-for-woocommerce') . '</p>';
            }
            echo '</td></tr></table></form>';
            self::form('disconnect', __('Disconnect', 'notra-for-woocommerce'), false);
        }

        echo '<h2>llms.txt</h2>';
        $enabled = (bool) Notra_Options::get('llms_enabled');
        echo '<p>' . ($enabled
            ? wp_kses_post(sprintf(__('Live at <a href="%s" target="_blank" rel="noopener">%s</a>. It lists your categories, products, posts and pages, and links to a Markdown version of every product.', 'notra-for-woocommerce'), esc_url(Notra_Llms::url()), esc_html(Notra_Llms::url())))
            : esc_html__('Publish an llms.txt that points AI agents to your categories, products, guides and pages.', 'notra-for-woocommerce')) . '</p>';
        self::form('toggle_llms', $enabled ? __('Turn off', 'notra-for-woocommerce') : __('Publish llms.txt', 'notra-for-woocommerce'), !$enabled);
    }
}
