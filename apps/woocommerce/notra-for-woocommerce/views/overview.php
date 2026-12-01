<?php

if (!defined('ABSPATH')) {
    exit;
}
?>
<?php if (!$tracking) : ?>
    <div class="notra-panel">
        <div class="notra-panel-body notra-summary">
            <div class="notra-summary-text">
                <p><strong><?php esc_html_e('Connect Notra to see AI traffic and visibility', 'notra-for-woocommerce'); ?></strong></p>
                <p class="notra-muted"><?php esc_html_e('The checks below work without an account. With Notra you also see AI crawlers, visits from assistants and how often ChatGPT, Claude, Gemini and Perplexity recommend your store.', 'notra-for-woocommerce'); ?></p>
            </div>
            <a class="button button-primary" href="<?php echo esc_url(Notra_Admin::url('settings')); ?>"><?php esc_html_e('Connect Notra', 'notra-for-woocommerce'); ?></a>
        </div>
    </div>
<?php endif; ?>

<h2><?php esc_html_e('Readiness', 'notra-for-woocommerce'); ?></h2>
<div class="notra-grid">
    <?php foreach ($readiness as $check) : ?>
        <a class="notra-metric" href="<?php echo esc_url($check['url']); ?>">
            <span class="notra-metric-label"><?php echo esc_html($check['label']); ?></span>
            <?php if ($check['score'] === null) : ?>
                <span class="notra-metric-value notra-muted"><?php esc_html_e('Not run', 'notra-for-woocommerce'); ?></span>
                <span class="notra-metric-hint"><?php esc_html_e('Run the check', 'notra-for-woocommerce'); ?></span>
            <?php else : ?>
                <span class="notra-metric-value notra-score is-<?php echo esc_attr(Notra_Admin::tone($check['score'])); ?>"><?php echo esc_html($check['score']); ?> <small>/ 100</small></span>
                <span class="notra-metric-hint"><?php echo esc_html(sprintf(__('Checked %s', 'notra-for-woocommerce'), $check['checked'])); ?></span>
            <?php endif; ?>
        </a>
    <?php endforeach; ?>
</div>

<?php if ($tracking) : ?>
    <h2><?php echo esc_html(sprintf(__('AI traffic, last %d days', 'notra-for-woocommerce'), $days)); ?></h2>
    <?php if (is_wp_error($traffic)) : ?>
        <div class="notice notice-warning inline"><p><?php echo esc_html($traffic->get_error_message()); ?></p></div>
    <?php else : ?>
        <div class="notra-grid">
            <?php foreach (array(
                'crawler' => __('AI crawler requests', 'notra-for-woocommerce'),
                'cited' => __('Read live for answers', 'notra-for-woocommerce'),
                'aiReferral' => __('Visits from assistants', 'notra-for-woocommerce'),
            ) as $key => $label) : ?>
                <div class="notra-metric">
                    <span class="notra-metric-label"><?php echo esc_html($label); ?></span>
                    <span class="notra-metric-value"><?php echo esc_html(number_format_i18n((int) $traffic['totals'][$key])); ?></span>
                </div>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>

    <div class="notra-panel">
        <div class="notra-panel-head">
            <h2><?php echo esc_html(sprintf(__('AI visibility, last %d days', 'notra-for-woocommerce'), $days)); ?></h2>
            <a href="<?php echo esc_url(Notra_Admin::url('visibility')); ?>"><?php esc_html_e('Manage prompts and competitors', 'notra-for-woocommerce'); ?></a>
        </div>
        <?php if ($assistants) : ?>
            <table class="widefat striped">
                <thead><tr>
                    <th><?php esc_html_e('Assistant', 'notra-for-woocommerce'); ?></th>
                    <th class="column-number"><?php esc_html_e('Mentioned you', 'notra-for-woocommerce'); ?></th>
                    <th class="column-number"><?php esc_html_e('Linked to your site', 'notra-for-woocommerce'); ?></th>
                    <th class="column-number"><?php esc_html_e('Average rank', 'notra-for-woocommerce'); ?></th>
                </tr></thead>
                <tbody>
                    <?php foreach ($assistants as $row) : ?>
                        <tr>
                            <td><?php echo esc_html($row['label']); ?></td>
                            <td class="column-number"><?php echo esc_html($row['mentioned']); ?></td>
                            <td class="column-number"><?php echo esc_html($row['linked']); ?></td>
                            <td class="column-number"><?php echo esc_html($row['rank']); ?></td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        <?php else : ?>
            <div class="notra-empty">
                <p><?php esc_html_e('No answers yet. Add the questions your shoppers ask and run a scan.', 'notra-for-woocommerce'); ?></p>
                <a class="button" href="<?php echo esc_url(Notra_Admin::url('visibility')); ?>"><?php esc_html_e('Add prompts', 'notra-for-woocommerce'); ?></a>
            </div>
        <?php endif; ?>
    </div>
<?php endif; ?>

<h2><?php echo esc_html(sprintf(__('Orders from AI assistants, last %d days', 'notra-for-woocommerce'), Notra_Attribution::DAYS)); ?></h2>
<?php if (count($orders['sources']) === 0) : ?>
    <div class="notra-panel">
        <div class="notra-empty">
            <p><?php esc_html_e('No orders from AI assistants yet. New orders are matched as they come in.', 'notra-for-woocommerce'); ?></p>
            <a class="button" href="<?php echo esc_url(Notra_Admin::url('revenue')); ?>"><?php esc_html_e('Check past orders', 'notra-for-woocommerce'); ?></a>
        </div>
    </div>
<?php else : ?>
    <div class="notra-grid">
        <?php foreach (array_slice($orders['sources'], 0, 4) as $row) : ?>
            <a class="notra-metric" href="<?php echo esc_url(Notra_Admin::url('revenue')); ?>">
                <span class="notra-metric-label"><?php echo esc_html(sprintf(_n('%1$s, %2$d order', '%1$s, %2$d orders', $row['orders'], 'notra-for-woocommerce'), $row['source'], $row['orders'])); ?></span>
                <span class="notra-metric-value"><?php echo esc_html(Notra_Admin::money($row['revenue'], $row['currency'])); ?></span>
            </a>
        <?php endforeach; ?>
    </div>
<?php endif; ?>
