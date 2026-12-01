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

        $days = '?days=' . Notra_Policy::report_days();
        $labels = self::cached_engine_labels($project_id);
        $paths = array(
            'prompts' => '/prompts',
            'suggestions' => '/prompts/suggestions',
            'scans' => '/scans?limit=1',
            'overview' => '/visibility/overview' . $days,
            'competitors' => '/competitors',
            'share' => '/visibility/competitor-share' . $days,
            'answers' => self::answers_path(null),
        );
        if ($labels === null) {
            $paths['engines'] = '/engines';
        }
        $report = $api->geo_many($project_id, $paths);
        if (is_wp_error($report['prompts'])) {
            return $report['prompts'];
        }

        $report['engine_labels'] = $labels !== null ? $labels : self::store_engine_labels($project_id, $report['engines']);
        unset($report['engines']);
        list($report['answers'], $report['answers_complete']) = self::latest_answers($api, $project_id, $report['answers']);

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
        $labels = self::cached_engine_labels($project_id);
        return $labels !== null ? $labels : self::store_engine_labels($project_id, $api->geo('GET', $project_id, '/engines'));
    }

    private static function cached_engine_labels($project_id)
    {
        $labels = get_transient(self::ENGINES_PREFIX . hash('sha256', $project_id));
        return is_array($labels) ? $labels : null;
    }

    private static function store_engine_labels($project_id, $result)
    {
        if (is_wp_error($result)) {
            return $result;
        }
        $labels = array_column($result['engines'], 'label', 'id');
        set_transient(self::ENGINES_PREFIX . hash('sha256', $project_id), $labels, 12 * HOUR_IN_SECONDS);
        return $labels;
    }

    private static function answers_path($cursor)
    {
        $path = '/visibility/prompt-results/summaries?limit=' . Notra_Policy::prompt()['answerPageSize'];
        return $cursor !== null ? $path . '&cursor=' . rawurlencode((string) $cursor) : $path;
    }

    /**
     * Follows the answer pages after $first, which was fetched with the rest of the report.
     */
    private static function latest_answers(Notra_Api $api, $project_id, $first)
    {
        if (is_wp_error($first)) {
            return array($first, false);
        }
        $answers = $first['results'];
        $cursor = $first['nextCursor'];
        for ($page = 1; $cursor !== null && $page < Notra_Policy::prompt()['answerPageLimit']; $page++) {
            $result = $api->geo('GET', $project_id, self::answers_path($cursor));
            if (is_wp_error($result)) {
                return array($answers, false);
            }
            $answers = array_merge($answers, $result['results']);
            $cursor = $result['nextCursor'];
        }
        return array($answers, $cursor === null);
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
