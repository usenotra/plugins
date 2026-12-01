<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Visibility_Admin
{
    const ACTIONS = array('add_prompts', 'prompt_action', 'run_scan', 'add_competitor', 'remove_competitor', 'suggest_competitors');

    public static function register()
    {
        foreach (self::ACTIONS as $action) {
            add_action('admin_post_notra_' . $action, function () use ($action) {
                self::dispatch($action);
            });
        }
    }

    private static function dispatch($action)
    {
        Notra_Admin::guard($action);
        $api = Notra_Api::from_settings();
        $project_id = (string) Notra_Options::get('project_id');
        if ($api === null || $project_id === '') {
            Notra_Admin::done('settings', __('Connect Notra and pick a project first.', 'notra-for-woocommerce'), 'error');
        }

        $result = self::$action($api, $project_id);
        Notra_Visibility::invalidate($project_id);
        $error = is_wp_error($result);
        Notra_Admin::done('visibility', $error ? $result->get_error_message() : $result, $error ? 'error' : 'success');
    }

    private static function action_result($result, $message)
    {
        return is_wp_error($result) ? $result : $message;
    }

    private static function posted($name, $multiline = false)
    {
        $value = isset($_POST[$name]) && is_string($_POST[$name]) ? wp_check_invalid_utf8(wp_unslash($_POST[$name])) : '';
        $value = (string) preg_replace($multiline ? '/[\x00-\x09\x0B\x0C\x0E-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/', '', $value);
        return trim($value);
    }

    private static function add_prompts(Notra_Api $api, $project_id)
    {
        $text = self::posted('prompts', true);
        $rows = array();
        foreach (preg_split('/\R/', $text) as $line) {
            if (trim($line) !== '') {
                $rows[] = array('prompt' => trim($line));
            }
        }
        if (count($rows) === 0) {
            return new WP_Error('notra_prompt_required', __('Type a question shoppers ask an AI assistant.', 'notra-for-woocommerce'));
        }
        $policy = Notra_Policy::prompt();
        foreach ($rows as $row) {
            $length = Notra_Policy::prompt_length($row['prompt']);
            if ($length < $policy['minLength'] || $length > $policy['maxLength']) {
                return new WP_Error('notra_prompt_length', sprintf(__('Each prompt needs %1$d to %2$d characters. Check "%3$s".', 'notra-for-woocommerce'), $policy['minLength'], $policy['maxLength'], wp_html_excerpt($row['prompt'], 60, '…')));
            }
        }
        $result = $api->geo('POST', $project_id, '/prompts/import', array('rows' => $rows));
        if (is_wp_error($result)) {
            return $result;
        }
        $message = sprintf(_n('Added %d prompt.', 'Added %d prompts.', (int) $result['imported'], 'notra-for-woocommerce'), (int) $result['imported']);
        if ((int) $result['skipped'] > 0) {
            $message .= ' ' . sprintf(_n('%d was already tracked.', '%d were already tracked.', (int) $result['skipped'], 'notra-for-woocommerce'), (int) $result['skipped']);
        }
        return $message . ' ' . __('Run a scan to see the answers.', 'notra-for-woocommerce');
    }

    private static function prompt_action(Notra_Api $api, $project_id)
    {
        $id = rawurlencode(self::posted('id'));
        $op = self::posted('op');
        switch ($op) {
            case 'pause':
            case 'resume':
                $resume = $op === 'resume';
                $result = $api->geo('PATCH', $project_id, '/prompts/' . $id, array('enabled' => $resume));
                return self::action_result($result, $resume ? __('Prompt is tracked again.', 'notra-for-woocommerce') : __('Prompt paused. Scans skip it until you resume it.', 'notra-for-woocommerce'));
            case 'delete':
                return self::action_result($api->geo('DELETE', $project_id, '/prompts/' . $id), __('Prompt removed.', 'notra-for-woocommerce'));
            case 'accept':
                return self::action_result($api->geo('POST', $project_id, '/prompts/suggestions/' . $id . '/accept'), __('Suggestion added to your prompts.', 'notra-for-woocommerce'));
            case 'dismiss':
                return self::action_result($api->geo('POST', $project_id, '/prompts/suggestions/' . $id . '/dismiss'), __('Suggestion dismissed.', 'notra-for-woocommerce'));
        }
        return new WP_Error('notra_unknown_action', __('Unknown action.', 'notra-for-woocommerce'));
    }

    private static function run_scan(Notra_Api $api, $project_id)
    {
        $result = $api->geo('POST', $project_id, '/scans', (object) array());
        $error = is_wp_error($result) ? $result->get_error_data() : null;
        if (is_array($error) && ($error['status'] ?? null) === 409) {
            $result = new WP_Error('notra_scan_running', __('A scan is already running. Its answers show up here as they arrive.', 'notra-for-woocommerce'));
        }
        return self::action_result($result, __('Scan started. Answers arrive over the next few minutes.', 'notra-for-woocommerce'));
    }

    private static function add_competitor(Notra_Api $api, $project_id)
    {
        $name = self::posted('name');
        $domain = strtolower(self::posted('domain'));
        $host = wp_parse_url(strpos($domain, '://') === false ? 'https://' . $domain : $domain, PHP_URL_HOST);
        if ($name === '') {
            return new WP_Error('notra_competitor_required', __('Enter the competitor\'s name.', 'notra-for-woocommerce'));
        }
        $body = array('name' => $name, 'domain' => is_string($host) && $host !== '' ? preg_replace('/^www\./', '', $host) : null);
        return self::action_result($api->geo('PUT', $project_id, '/competitors', $body), sprintf(__('Tracking %s in AI answers.', 'notra-for-woocommerce'), $name));
    }

    private static function remove_competitor(Notra_Api $api, $project_id)
    {
        $name = self::posted('name');
        return self::action_result($api->geo('DELETE', $project_id, '/competitors/' . rawurlencode($name)), sprintf(__('Stopped tracking %s.', 'notra-for-woocommerce'), $name));
    }

    private static function suggest_competitors(Notra_Api $api, $project_id)
    {
        $host = (string) wp_parse_url(home_url(), PHP_URL_HOST);
        $result = $api->geo('GET', $project_id, '/competitors/suggestions?domain=' . rawurlencode($host));
        if (is_wp_error($result)) {
            return $result;
        }
        Notra_Visibility::save_suggested_competitors($project_id, $result['competitors']);
        return count($result['competitors']) > 0 ? __('Here are competitors Notra found for your store.', 'notra-for-woocommerce') : __('Notra found no competitors for your store. Add them by name instead.', 'notra-for-woocommerce');
    }

    public static function render()
    {
        $api = Notra_Api::from_settings();
        $project_id = (string) Notra_Options::get('project_id');
        $report = $api !== null && $project_id !== '' ? Notra_Visibility::load($api, $project_id) : null;
        $error = is_wp_error($report) ? $report->get_error_message() : '';
        $view = is_array($report) ? self::view_data($report, $project_id) : null;
        require NOTRA_WC_DIR . 'views/visibility.php';
    }

    private static function view_data(array $report, $project_id)
    {
        $project_query = '?project=' . rawurlencode($project_id);
        $dashboard = Notra_Api::dashboard_url('/' . rawurlencode((string) $report['prompts']['organization']['slug']) . '/geo');
        $labels = is_wp_error($report['engine_labels']) ? array() : $report['engine_labels'];
        $engines = is_wp_error($report['overview']) ? array() : $report['overview']['engines'];
        $assistants = array();
        foreach ($engines as $engine) {
            $assistants[] = array(
                $labels[$engine['engine']] ?? $engine['engine'],
                number_format_i18n((int) $engine['checks']),
                round($engine['mentionRate'] * 100) . '%',
                number_format_i18n((int) $engine['citations']),
                $engine['avgPosition'] === null ? '–' : '#' . $engine['avgPosition'],
            );
        }

        $answers = array();
        foreach (is_wp_error($report['answers']) ? array() : $report['answers'] as $answer) {
            $answers[$answer['promptId']][] = self::answer_badge($answer, $labels[$answer['engine']] ?? $answer['engine']);
        }
        $prompts = $report['prompts']['prompts'];
        foreach ($prompts as &$prompt) {
            $prompt['answers'] = $answers[$prompt['id']] ?? array();
        }
        unset($prompt);

        $suggestions = is_wp_error($report['suggestions']) ? array() : $report['suggestions']['suggestions'];
        foreach ($suggestions as &$suggestion) {
            $clicks = array_sum(array_column($suggestion['keywords'], 'clicks'));
            $suggestion['clicks'] = sprintf(_n('%d search click', '%d search clicks', $clicks, 'notra-for-woocommerce'), $clicks);
        }
        unset($suggestion);

        return array(
            'dashboard_url' => $dashboard . $project_query,
            'prompts_url' => $dashboard . '/prompts' . $project_query,
            'report_days' => Notra_Policy::report_days(),
            'scan' => self::scan_status($report['scans']),
            'assistants' => $assistants,
            'prompts' => $prompts,
            'suggestions' => $suggestions,
            'answers_error' => is_wp_error($report['answers']) ? $report['answers']->get_error_message() : '',
            'answers_complete' => $report['answers_complete'],
            'competitors' => self::competitor_rows($report, $engines, $project_id),
        );
    }

    private static function scan_status($scans)
    {
        if (is_wp_error($scans)) {
            return array('error' => $scans->get_error_message());
        }
        $scan = $scans['scans'][0] ?? null;
        if ($scan === null) {
            return array('text' => __('No scans yet. Add a few prompts, then run your first scan.', 'notra-for-woocommerce'));
        }

        $summary = $scan['summary'];
        if ($scan['status'] === 'running') {
            $progress = $summary['plannedChecks'] !== null
                ? sprintf(__('%1$d of %2$d answers collected.', 'notra-for-woocommerce'), $summary['completedChecks'], $summary['plannedChecks'])
                : sprintf(_n('%d answer collected.', '%d answers collected.', $summary['completedChecks'], 'notra-for-woocommerce'), $summary['completedChecks']);
            return array(
                'tone' => 'warn',
                'badge' => __('Running', 'notra-for-woocommerce'),
                'text' => sprintf(__('Started %s.', 'notra-for-woocommerce'), self::ago($scan['startedAt'])) . ' ' . $progress,
                'refresh_url' => Notra_Admin::url('visibility'),
            );
        }
        if ($scan['status'] === 'failed') {
            return array(
                'tone' => 'bad',
                'badge' => __('Failed', 'notra-for-woocommerce'),
                'text' => sprintf(__('The last scan, %1$s, failed: %2$s', 'notra-for-woocommerce'), self::ago($scan['startedAt']), (string) $scan['errorMessage']),
            );
        }
        return array(
            'tone' => 'good',
            'badge' => __('Done', 'notra-for-woocommerce'),
            'text' => sprintf(__('Last scan finished %1$s. %2$d of %3$d answers mentioned your store.', 'notra-for-woocommerce'), self::ago((string) $scan['finishedAt']), $summary['mentionCount'], $summary['completedChecks']),
        );
    }

    private static function ago($iso)
    {
        return sprintf(__('%s ago', 'notra-for-woocommerce'), human_time_diff((int) strtotime($iso)));
    }

    private static function answer_badge(array $answer, $label)
    {
        $text = $answer['mentioned']
            ? ($answer['position'] !== null ? sprintf(__('%1$s: #%2$d', 'notra-for-woocommerce'), $label, $answer['position']) : sprintf(__('%s: mentioned', 'notra-for-woocommerce'), $label))
            : sprintf(__('%s: not mentioned', 'notra-for-woocommerce'), $label);
        if ($answer['ownedSourceCited']) {
            $text .= ', ' . __('linked', 'notra-for-woocommerce');
        }
        return array(
            'tone' => $answer['mentioned'] ? 'good' : 'bad',
            'text' => $text,
            'title' => $answer['answerExcerpt'] . (count($answer['competitors']) > 0 ? "\n\n" . sprintf(__('Also named: %s', 'notra-for-woocommerce'), implode(', ', $answer['competitors'])) : ''),
        );
    }

    private static function competitor_rows(array $report, array $engines, $project_id)
    {
        if (is_wp_error($report['competitors'])) {
            return array('error' => $report['competitors']->get_error_message());
        }

        $mentions = array();
        foreach (is_wp_error($report['share']) ? array() : $report['share']['points'] as $point) {
            $mentions[strtolower($point['brand'])] = (int) $point['mentions'];
        }
        $tracked = array();
        $rows = array();
        foreach ($report['competitors']['competitors'] as $competitor) {
            $key = strtolower($competitor['name']);
            $tracked[$key] = true;
            $competitor['mentions'] = number_format_i18n($mentions[$key] ?? 0);
            $rows[] = $competitor;
        }
        $suggested = array_filter(Notra_Visibility::suggested_competitors($project_id), function ($candidate) use ($tracked) {
            return !isset($tracked[strtolower($candidate['name'])]);
        });
        return array(
            'store' => array(
                'name' => __('Your store', 'notra-for-woocommerce'),
                'domain' => (string) wp_parse_url(home_url(), PHP_URL_HOST),
                'mentions' => number_format_i18n(array_sum(array_column($engines, 'mentions'))),
            ),
            'rows' => $rows,
            'suggested' => $suggested,
        );
    }
}
