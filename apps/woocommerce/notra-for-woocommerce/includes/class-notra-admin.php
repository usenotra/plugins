<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Admin
{
    const SLUG = 'notra';
    const CAPABILITY = 'manage_woocommerce';
    const NOTICE_KEY = 'notra_wc_notice_';
    const ACTIONS = array('run_crawl', 'run_products', 'run_blog', 'refresh_revenue', 'save_key', 'select_project', 'disconnect', 'toggle_llms');

    public static function register()
    {
        add_action('admin_menu', array(__CLASS__, 'menu'), 60);
        foreach (self::ACTIONS as $action) {
            add_action('admin_post_notra_' . $action, array(__CLASS__, 'handle_' . $action));
        }
        add_filter('plugin_action_links_' . plugin_basename(NOTRA_WC_FILE), array(__CLASS__, 'action_links'));
        add_action('admin_enqueue_scripts', array(__CLASS__, 'enqueue'));
    }

    public static function enqueue($hook)
    {
        if ($hook === 'woocommerce_page_' . self::SLUG) {
            wp_enqueue_style('notra-admin', NOTRA_WC_URL . 'assets/admin.css', array(), NOTRA_WC_VERSION);
        }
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

    public static function url($tab = 'overview')
    {
        return admin_url('admin.php?page=' . self::SLUG . '&tab=' . $tab);
    }

    public static function guard($action)
    {
        if (!current_user_can(self::CAPABILITY)) {
            wp_die(esc_html__('You are not allowed to do this.', 'notra-for-woocommerce'), 403);
        }
        check_admin_referer('notra_' . $action);
    }

    public static function done($tab, $message, $type = 'success')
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

    /**
     * A one-button form for an admin action. $style is primary, secondary, link or delete (a red link).
     */
    public static function form($action, $label, $style = 'primary', array $fields = array(), $confirm = '')
    {
        $classes = array(
            'primary' => 'button button-primary',
            'secondary' => 'button',
            'link' => 'button-link',
            'delete' => 'button-link button-link-delete',
        );
        $ask = $confirm !== '' ? 'if(!confirm(this.dataset.confirm))return false;' : '';
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '" class="notra-inline-form" data-confirm="' . self::exact_attr($confirm) . '" onsubmit="' . $ask . 'this.querySelector(\'[type=submit]\').disabled=true;this.querySelector(\'.spinner\').classList.add(\'is-active\')">';
        echo '<input type="hidden" name="action" value="notra_' . esc_attr($action) . '">';
        wp_nonce_field('notra_' . $action);
        foreach ($fields as $name => $value) {
            echo '<input type="hidden" name="' . esc_attr($name) . '" value="' . self::exact_attr($value) . '">';
        }
        echo '<button type="submit" class="' . esc_attr(isset($classes[$style]) ? $classes[$style] : $classes['primary']) . '">' . esc_html($label) . '</button>';
        echo '<span class="spinner"></span></form>';
    }

    public static function tone($score)
    {
        return $score >= 80 ? 'good' : ($score >= 50 ? 'warn' : 'bad');
    }

    public static function ago($iso)
    {
        return sprintf(__('%s ago', 'notra-for-woocommerce'), human_time_diff((int) strtotime((string) $iso)));
    }

    public static function handle_run_crawl()
    {
        self::guard('run_crawl');
        $async = !empty($_POST['crawl_async']);
        $id = isset($_POST['crawl_id']) && is_string($_POST['crawl_id']) ? sanitize_key(wp_unslash($_POST['crawl_id'])) : '';
        $key = 'notra_crawl_' . get_current_user_id() . '_' . $id;
        $state = $id === '' ? Notra_Crawl::start() : get_transient($key);
        if (!is_array($state)) {
            if ($async) {
                wp_send_json_error(null, 410);
            }
            self::done('crawl', __('This check expired. Run it again.', 'notra-for-woocommerce'), 'error');
        }
        $state = Notra_Crawl::advance($state);
        if ($id !== '') {
            delete_transient($key);
        }
        if ($state['pending']) {
            $next = wp_generate_uuid4();
            $key = 'notra_crawl_' . get_current_user_id() . '_' . $next;
            if (!set_transient($key, $state, 10 * MINUTE_IN_SECONDS)) {
                if ($async) {
                    wp_send_json_error(null, 500);
                }
                self::done('crawl', __('Could not save crawl progress. Please try again.', 'notra-for-woocommerce'), 'error');
            }
            if ($async) {
                wp_send_json_success(array('id' => $next, 'progress' => self::crawl_progress($state)));
            }
            wp_safe_redirect(add_query_arg('crawl_id', $next, self::url('crawl')));
            exit;
        }
        $report = Notra_Crawl::report($state);
        Notra_Options::save_report('crawl', $report);
        if ($async) {
            wp_send_json_success(array('redirect' => self::url('crawl')));
        }
        self::done('crawl', sprintf(__('Crawl check finished: %d / 100.', 'notra-for-woocommerce'), $report['score']));
    }

    public static function crawl_progress(array $state)
    {
        $completed = count($state['pages']);
        return sprintf(__('Checking your store… %1$d of %2$d requests complete.', 'notra-for-woocommerce'), $completed, $completed + count($state['pending']));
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
        if (is_wp_error($domains)) {
            self::done('settings', $domains->get_error_message(), 'error');
        }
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

        if ($domains === 'missing-settings') {
            self::done('settings', __('Finish the project setup in Notra, then select the project again to add your domain.', 'notra-for-woocommerce'), 'warning');
        }
        self::done('settings', sprintf(__('Tracking %s.', 'notra-for-woocommerce'), $project['name']));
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

    public static function badge($score)
    {
        if ($score === null) {
            return '<span class="notra-badge">' . esc_html__('Not run', 'notra-for-woocommerce') . '</span>';
        }
        return '<span class="notra-badge notra-' . self::tone($score) . '">' . esc_html($score . ' / 100') . '</span>';
    }

    public static function money($amount, $currency)
    {
        return wp_strip_all_tags(wc_price($amount, array('currency' => $currency, 'decimals' => 0)));
    }

    private static function view($name, array $data = array())
    {
        extract($data, EXTR_SKIP);
        require NOTRA_WC_DIR . 'views/' . $name . '.php';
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
        $notice = get_transient(self::NOTICE_KEY . get_current_user_id());
        if (is_array($notice)) {
            delete_transient(self::NOTICE_KEY . get_current_user_id());
        }

        echo '<div class="wrap notra">';
        self::view('header', array(
            'tab' => $tab,
            'tabs' => $tabs,
            'notice' => is_array($notice) ? $notice : null,
            'connected' => Notra_Options::is_connected(),
            'project_name' => (string) Notra_Options::get('project_name'),
            'organization_name' => (string) Notra_Options::get('organization_name'),
        ));
        if ($tab === 'visibility') {
            Notra_Visibility_Admin::render();
        } else {
            call_user_func(array(__CLASS__, 'render_' . $tab));
        }
        echo '</div>';
    }

    public static function render_overview()
    {
        $readiness = array();
        foreach (array(
            'crawl' => __('Can AI crawl your store?', 'notra-for-woocommerce'),
            'products' => __('Product readiness', 'notra-for-woocommerce'),
            'blog' => __('Blog readiness', 'notra-for-woocommerce'),
        ) as $tab => $label) {
            $stored = Notra_Options::report($tab);
            $readiness[] = array(
                'label' => $label,
                'url' => self::url($tab),
                'score' => $stored ? (int) $stored['report']['score'] : null,
                'checked' => $stored ? self::ago($stored['created_at']) : '',
            );
        }

        $api = Notra_Api::from_settings();
        $project_id = (string) Notra_Options::get('project_id');
        $traffic = null;
        $assistants = array();
        if ($api !== null && $project_id !== '') {
            $days = '?days=' . Notra_Policy::report_days();
            $reports = $api->geo_many($project_id, array(
                'traffic' => '/traffic/overview' . $days . '&host=' . rawurlencode((string) wp_parse_url(home_url(), PHP_URL_HOST)),
                'visibility' => '/visibility/overview' . $days,
            ));
            $traffic = $reports['traffic'];
            $visibility = $reports['visibility'];
            $labels = Notra_Visibility::engine_labels($api, $project_id);
            $labels = is_wp_error($labels) ? array() : $labels;
            foreach (is_wp_error($visibility) ? array() : $visibility['engines'] as $engine) {
                $assistants[] = array(
                    'label' => isset($labels[$engine['engine']]) ? $labels[$engine['engine']] : $engine['engine'],
                    'mentioned' => round($engine['mentionRate'] * 100) . '%',
                    'linked' => number_format_i18n((int) $engine['citations']),
                    'rank' => $engine['avgPosition'] === null ? '–' : '#' . $engine['avgPosition'],
                );
            }
        }

        self::view('overview', array(
            'readiness' => $readiness,
            'tracking' => $api !== null && $project_id !== '',
            'traffic' => $traffic,
            'assistants' => $assistants,
            'orders' => Notra_Attribution::summary(),
            'days' => Notra_Policy::report_days(),
        ));
    }

    public static function render_crawl()
    {
        wp_enqueue_script('notra-crawl', NOTRA_WC_URL . 'assets/crawl.js', array(), NOTRA_WC_VERSION, true);
        $stored = Notra_Options::report('crawl');
        $id = isset($_GET['crawl_id']) && is_string($_GET['crawl_id']) ? sanitize_key(wp_unslash($_GET['crawl_id'])) : '';
        $progress = $id !== '' ? get_transient('notra_crawl_' . get_current_user_id() . '_' . $id) : false;
        $counts = array('ok' => 0, 'blocked' => 0, 'intentional' => 0, 'unknown' => 0);
        $checks = array();
        if ($stored) {
            foreach ($stored['report']['agents'] as $agent) {
                $counts[$agent['status']]++;
            }
            $checks = $stored['report']['site'];
            usort($checks, function ($a, $b) {
                return (int) $a['passed'] - (int) $b['passed'];
            });
        }
        self::view('crawl', array('progress' => $progress, 'id' => $id, 'stored' => $stored, 'counts' => $counts, 'checks' => $checks));
    }

    public static function render_readiness($kind, $action, $label, $intro, $item_label)
    {
        $stored = Notra_Options::report($kind);
        $items = array();
        if ($stored) {
            foreach (array_slice($stored['report']['items'], 0, 50) as $item) {
                $item['missing'] = array_values(array_map(function ($check) {
                    return $check['label'];
                }, array_filter($item['checks'], function ($check) {
                    return !$check['passed'];
                })));
                $items[] = $item;
            }
        }
        self::view('readiness', compact('stored', 'action', 'label', 'intro', 'item_label', 'items'));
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
        self::view('revenue', array('summary' => Notra_Attribution::summary(), 'days' => Notra_Policy::report_days()));
    }

    public static function render_settings()
    {
        $connected = Notra_Options::is_connected();
        $projects = array();
        $projects_error = '';
        $current = (string) Notra_Options::get('project_id');
        if ($connected) {
            $api = Notra_Api::from_settings();
            $list = $api ? $api->list_projects() : null;
            if (is_wp_error($list)) {
                $projects_error = $list->get_error_message();
            }
            $projects = is_array($list) ? $list['projects'] : array();
            if ($current !== '' && !in_array($current, array_column($projects, 'id'), true)) {
                array_unshift($projects, array('id' => $current, 'name' => (string) Notra_Options::get('project_name')));
            }
        }
        self::view('settings', array(
            'connected' => $connected,
            'organization_name' => (string) Notra_Options::get('organization_name'),
            'projects' => $projects,
            'projects_error' => $projects_error,
            'current' => $current,
            'selected' => $current !== '' ? $current : (count($projects) > 0 ? (string) $projects[0]['id'] : 'new'),
            'tracking' => Notra_Options::is_tracking(),
            'llms_enabled' => (bool) Notra_Options::get('llms_enabled'),
        ));
    }
}
