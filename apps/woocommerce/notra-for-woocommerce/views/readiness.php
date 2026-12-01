<?php

if (!defined('ABSPATH')) {
    exit;
}
?>
<div class="notra-panel">
    <div class="notra-panel-body">
        <div class="notra-summary">
            <?php if ($stored) : ?>
                <?php $report = $stored['report']; ?>
                <div class="notra-summary-main">
                    <span class="notra-score is-<?php echo esc_attr(Notra_Admin::tone((int) $report['score'])); ?>"><?php echo esc_html($report['score']); ?> <small>/ 100</small></span>
                    <div class="notra-summary-text">
                        <p><strong><?php echo esc_html(sprintf(__('%1$d %2$s checked', 'notra-for-woocommerce'), $report['total'], $item_label)); ?></strong></p>
                        <p class="notra-muted"><?php echo esc_html(sprintf(__('Last run %s', 'notra-for-woocommerce'), Notra_Admin::ago($stored['created_at']))); ?></p>
                    </div>
                </div>
            <?php else : ?>
                <p class="notra-summary-text notra-muted"><?php echo esc_html($intro); ?></p>
            <?php endif; ?>
            <?php Notra_Admin::form($action, $stored ? __('Scan again', 'notra-for-woocommerce') : $label); ?>
        </div>
    <?php if ($stored) : ?>
        <p class="notra-panel-note"><?php echo esc_html($intro); ?></p>
    <?php endif; ?>
    </div>
</div>

<?php if (!$stored) {
    return;
} ?>

<?php if (count($report['issues']) > 0) : ?>
    <div class="notra-panel">
        <div class="notra-panel-head"><h2><?php esc_html_e('Fix these first', 'notra-for-woocommerce'); ?></h2></div>
        <table class="widefat striped">
            <thead><tr>
                <th><?php esc_html_e('Check', 'notra-for-woocommerce'); ?></th>
                <th class="column-number"><?php esc_html_e('Failing', 'notra-for-woocommerce'); ?></th>
                <th><?php esc_html_e('How to fix it', 'notra-for-woocommerce'); ?></th>
            </tr></thead>
            <tbody>
                <?php foreach ($report['issues'] as $issue) : ?>
                    <tr>
                        <td><?php echo esc_html($issue['label']); ?></td>
                        <td class="column-number"><?php echo esc_html($issue['failing']); ?></td>
                        <td><?php echo esc_html($issue['fix']); ?></td>
                    </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
<?php endif; ?>

<div class="notra-panel">
    <div class="notra-panel-head"><h2><?php esc_html_e('Lowest scoring', 'notra-for-woocommerce'); ?></h2></div>
    <table class="widefat striped">
        <thead><tr>
            <th class="column-primary"><?php esc_html_e('Title', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Score', 'notra-for-woocommerce'); ?></th>
            <th><?php esc_html_e('Missing', 'notra-for-woocommerce'); ?></th>
        </tr></thead>
        <tbody>
            <?php foreach ($items as $item) : ?>
                <tr>
                    <td class="column-primary"><a href="<?php echo esc_url($item['edit_url']); ?>"><strong><?php echo esc_html($item['title']); ?></strong></a></td>
                    <td><?php echo Notra_Admin::badge((int) $item['score']); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- badge() escapes. ?></td>
                    <td><?php echo esc_html($item['missing'] ? implode(', ', $item['missing']) : __('Nothing', 'notra-for-woocommerce')); ?></td>
                </tr>
            <?php endforeach; ?>
        </tbody>
    </table>
</div>
