<?php

if (!defined('ABSPATH')) {
    exit;
}

$purposes = array('training' => __('Model training', 'notra-for-woocommerce'), 'search' => __('AI search index', 'notra-for-woocommerce'), 'user' => __('Live answers', 'notra-for-woocommerce'));
$statuses = array('ok' => array('good', __('Allowed', 'notra-for-woocommerce')), 'blocked' => array('bad', __('Blocked', 'notra-for-woocommerce')), 'intentional' => array('warn', __('Blocked (training)', 'notra-for-woocommerce')));
$statuses['unknown'] = array('warn', __('Unverified', 'notra-for-woocommerce'));
$intro = __('Checks your robots.txt for every major AI crawler, requests your store with their user agents, and looks for a sitemap, llms.txt, noindex tags, Product schema and content that only renders with JavaScript.', 'notra-for-woocommerce');
?>
<div class="notra-panel">
    <div class="notra-panel-body">
        <div class="notra-summary">
            <?php if ($stored) : ?>
                <?php $report = $stored['report']; ?>
                <div class="notra-summary-main">
                    <span class="notra-score is-<?php echo esc_attr(Notra_Admin::tone((int) $report['score'])); ?>"><?php echo esc_html($report['score']); ?> <small>/ 100</small></span>
                    <div class="notra-summary-text">
                        <p><strong><?php echo esc_html($report['base_url']); ?></strong> <span class="notra-muted"><?php echo esc_html(sprintf(__('checked %s', 'notra-for-woocommerce'), Notra_Admin::ago($stored['created_at']))); ?></span></p>
                        <div class="notra-chips">
                            <span class="notra-badge notra-good"><?php echo esc_html(sprintf(__('%d allowed', 'notra-for-woocommerce'), $counts['ok'])); ?></span>
                            <?php if ($counts['unknown'] > 0) : ?>
                                <span class="notra-badge notra-warn"><?php echo esc_html(sprintf(__('%d unverified', 'notra-for-woocommerce'), $counts['unknown'])); ?></span>
                            <?php endif; ?>
                            <?php if ($counts['blocked'] > 0) : ?>
                                <span class="notra-badge notra-bad"><?php echo esc_html(sprintf(__('%d blocked', 'notra-for-woocommerce'), $counts['blocked'])); ?></span>
                            <?php endif; ?>
                            <?php if ($counts['intentional'] > 0) : ?>
                                <span class="notra-badge notra-warn"><?php echo esc_html(sprintf(__('%d training crawlers blocked', 'notra-for-woocommerce'), $counts['intentional'])); ?></span>
                            <?php endif; ?>
                        </div>
                    </div>
                </div>
            <?php else : ?>
                <p class="notra-summary-text notra-muted"><?php echo esc_html($intro); ?></p>
            <?php endif; ?>
            <div id="notra-crawl">
                <span role="status" data-error="<?php esc_attr_e('Check interrupted. Please try again.', 'notra-for-woocommerce'); ?>" data-start="<?php esc_attr_e('Checking your store…', 'notra-for-woocommerce'); ?>"><?php echo $progress ? esc_html(Notra_Admin::crawl_progress($progress)) : ''; ?></span>
                <?php
                $label = $stored ? __('Check again', 'notra-for-woocommerce') : __('Run check', 'notra-for-woocommerce');
                Notra_Admin::form('run_crawl', $progress ? __('Continue check', 'notra-for-woocommerce') : $label, 'primary', $progress ? array('crawl_id' => $id) : array());
                ?>
            </div>
        </div>
    <?php if ($stored) : ?>
        <p class="notra-panel-note"><?php echo esc_html($intro); ?></p>
    <?php endif; ?>
    </div>
</div>

<?php if (!$stored) {
    return;
} ?>

<div class="notra-panel">
    <div class="notra-panel-head"><h2><?php esc_html_e('AI agents', 'notra-for-woocommerce'); ?></h2></div>
    <table class="widefat striped">
        <thead><tr>
            <th><?php esc_html_e('Agent', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Used for', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('robots.txt', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Live request', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Status', 'notra-for-woocommerce'); ?></th>
        </tr></thead>
        <tbody>
            <?php foreach ($report['agents'] as $agent) : ?>
                <?php
                $live = $agent['live_status'] === null && $agent['live_reason'] === null
                    ? __('robots.txt only', 'notra-for-woocommerce')
                    : ($agent['live_reason'] !== null ? $agent['live_reason'] : 'HTTP ' . $agent['live_status']);
                $status = $statuses[$agent['status']];
                ?>
                <tr>
                    <td><strong><?php echo esc_html($agent['token']); ?></strong><span class="notra-secondary-line"><?php echo esc_html($agent['operator']); ?></span></td>
                    <td><?php echo esc_html($purposes[$agent['purpose']]); ?></td>
                    <td><?php echo esc_html($agent['robots_allowed'] === null ? __('Unverified', 'notra-for-woocommerce') : ($agent['robots_allowed'] ? __('Allowed', 'notra-for-woocommerce') : (string) $agent['robots_rule'])); ?></td>
                    <td><?php echo esc_html($live); ?></td>
                    <td><span class="notra-badge notra-<?php echo esc_attr($status[0]); ?>"><?php echo esc_html($status[1]); ?></span></td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
</div>

<div class="notra-panel">
    <div class="notra-panel-head"><h2><?php esc_html_e('Store checks', 'notra-for-woocommerce'); ?></h2></div>
    <table class="widefat striped">
        <thead><tr>
            <th><?php esc_html_e('Check', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Result', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Details', 'notra-for-woocommerce'); ?></th>
        </tr></thead>
        <tbody>
            <?php foreach ($checks as $check) : ?>
                <tr>
                    <td><?php echo esc_html($check['label']); ?></td>
                    <td><span class="notra-badge notra-<?php echo $check['passed'] ? 'good' : 'bad'; ?>"><?php echo esc_html($check['passed'] ? __('Pass', 'notra-for-woocommerce') : __('Fix', 'notra-for-woocommerce')); ?></span></td>
                    <td>
                        <?php echo esc_html($check['detail']); ?>
                        <?php if (!$check['passed']) : ?>
                            <span class="notra-secondary-line"><?php echo esc_html($check['fix']); ?></span>
                        <?php endif; ?>
                    </td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
</div>

<p class="notra-footnote"><?php esc_html_e("Live requests come from your own server with each crawler's user agent. A firewall that verifies crawler IP ranges can treat them differently from the real crawler. Training crawlers are scored separately, because blocking them doesn't hide you from AI search.", 'notra-for-woocommerce'); ?></p>
