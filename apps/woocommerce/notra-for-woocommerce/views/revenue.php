<?php

if (!defined('ABSPATH')) {
    exit;
}
?>
<div class="notra-panel">
    <div class="notra-panel-body notra-summary">
        <p class="notra-summary-text notra-muted"><?php esc_html_e('Uses WooCommerce order attribution. An order counts when the visit came from an AI assistant by its referrer or a utm_source such as chatgpt.com. Many assistant apps send no referrer, so treat this as a lower bound.', 'notra-for-woocommerce'); ?></p>
        <?php Notra_Admin::form('refresh_revenue', __('Refresh', 'notra-for-woocommerce'), 'secondary'); ?>
    </div>
</div>

<?php if (count($summary['sources']) === 0) : ?>
    <div class="notra-panel">
        <div class="notra-empty"><p><?php echo esc_html(sprintf(__('No orders from AI assistants in the last %d days.', 'notra-for-woocommerce'), Notra_Attribution::DAYS)); ?></p></div>
    </div>
    <?php return; ?>
<?php endif; ?>

<div class="notra-grid">
    <?php foreach ($summary['sources'] as $row) : ?>
        <div class="notra-metric">
            <span class="notra-metric-label"><?php echo esc_html(sprintf(_n('%1$s, %2$d order', '%1$s, %2$d orders', $row['orders'], 'notra-for-woocommerce'), $row['source'], $row['orders'])); ?></span>
            <span class="notra-metric-value"><?php echo esc_html(Notra_Admin::money($row['revenue'], $row['currency'])); ?></span>
        </div>
    <?php endforeach; ?>
</div>

<div class="notra-panel">
    <div class="notra-panel-head"><h2><?php esc_html_e('Recent AI orders', 'notra-for-woocommerce'); ?></h2></div>
    <table class="widefat striped">
        <thead><tr>
            <th><?php esc_html_e('Order', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Assistant', 'notra-for-woocommerce'); ?></th>
            <th class="column-number"><?php esc_html_e('Total', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Date', 'notra-for-woocommerce'); ?></th>
        </tr></thead>
        <tbody>
            <?php foreach ($summary['recent'] as $order) : ?>
                <tr>
                    <td><a href="<?php echo esc_url($order['edit_url']); ?>">#<?php echo esc_html($order['number']); ?></a></td>
                    <td><?php echo esc_html($order['source']); ?></td>
                    <td class="column-number"><?php echo esc_html(Notra_Admin::money($order['total'], $order['currency'])); ?></td>
                    <td><?php echo esc_html($order['date']); ?></td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
</div>
