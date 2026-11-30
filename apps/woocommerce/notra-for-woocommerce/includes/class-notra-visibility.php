<?php

if (!defined('ABSPATH')) {
    exit;
}

final class Notra_Visibility
{
    const REPORT_PREFIX = 'notra_wc_visibility_';
    const ENGINES_PREFIX = 'notra_wc_engines_';
    const SUGGESTIONS_PREFIX = 'notra_wc_competitor_suggestions_';

    public static function load(Notra_Api $api, $project_id)
    {
        $key = self::REPORT_PREFIX . hash('sha256', $project_id);
        $cached = get_transient($key);
        if (is_array($cached)) {
            return $cached;
        }

        $prompts = $api->geo('GET', $project_id, '/prompts');
        if (is_wp_error($prompts)) {
            return $prompts;
        }

        $report = array(
            'prompts' => $prompts,
            'suggestions' => $api->geo('GET', $project_id, '/prompts/suggestions'),
            'scans' => $api->geo('GET', $project_id, '/scans?limit=1'),
            'overview' => $api->visibility_overview($project_id),
            'competitors' => $api->geo('GET', $project_id, '/competitors'),
            'share' => $api->geo('GET', $project_id, '/visibility/competitor-share?days=' . Notra_Policy::report_days()),
            'engine_labels' => self::engine_labels($api, $project_id),
        );
        list($report['answers'], $report['answers_complete']) = self::latest_answers($api, $project_id);

        $scan = is_wp_error($report['scans']) ? null : ($report['scans']['scans'][0] ?? null);
        if ($report['answers_complete'] && ($scan['status'] ?? null) !== 'running' && !array_filter($report, 'is_wp_error')) {
            set_transient($key, $report, MINUTE_IN_SECONDS);
        }
        return $report;
    }

    public static function invalidate($project_id)
    {
        delete_transient(self::REPORT_PREFIX . hash('sha256', $project_id));
    }

    public static function engine_labels(Notra_Api $api, $project_id)
    {
        $key = self::ENGINES_PREFIX . hash('sha256', $project_id);
        $labels = get_transient($key);
        if (is_array($labels)) {
            return $labels;
        }
        $result = $api->geo('GET', $project_id, '/engines');
        if (is_wp_error($result)) {
            return $result;
        }
        $labels = array_column($result['engines'], 'label', 'id');
        set_transient($key, $labels, 12 * HOUR_IN_SECONDS);
        return $labels;
    }

    private static function latest_answers(Notra_Api $api, $project_id)
    {
        $policy = Notra_Policy::prompt();
        $path = '/visibility/prompt-results/summaries?limit=' . $policy['answerPageSize'];
        $answers = array();
        $cursor = null;
        for ($page = 0; $page < $policy['answerPageLimit']; $page++) {
            $result = $api->geo('GET', $project_id, $path . ($cursor !== null ? '&cursor=' . rawurlencode($cursor) : ''));
            if (is_wp_error($result)) {
                return array($page === 0 ? $result : $answers, false);
            }
            $answers = array_merge($answers, $result['results']);
            $cursor = $result['nextCursor'];
            if ($cursor === null) {
                return array($answers, true);
            }
        }
        return array($answers, false);
    }

    private static function suggestions_key($project_id)
    {
        return self::SUGGESTIONS_PREFIX . get_current_user_id() . '_' . hash('sha256', $project_id);
    }

    public static function save_suggested_competitors($project_id, array $competitors)
    {
        set_transient(self::suggestions_key($project_id), $competitors, HOUR_IN_SECONDS);
    }

    public static function suggested_competitors($project_id)
    {
        $suggestions = get_transient(self::suggestions_key($project_id));
        return is_array($suggestions) ? $suggestions : array();
    }
}
