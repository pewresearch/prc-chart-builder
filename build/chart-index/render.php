<?php
/**
 * Render callback for prc-chart-builder/chart-index.
 *
 * @package PRC\Platform\Chart_Builder
 * @var array $attributes Block attributes.
 */

echo \PRC\Platform\Chart_Builder\Chart_Index::render_index( $attributes ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
