<?php
/**
 * Workspace Chart Index block.
 *
 * @package PRC\Platform\Chart_Builder
 */

declare(strict_types=1);

namespace PRC\Platform\Chart_Builder;

/**
 * Dynamic block that renders all charts in a workspace with heading anchors.
 *
 * Internal review tool for sharing a preview link of all charts in a workspace
 * (including drafts) with people who are not logged into WordPress. It is
 * intentionally not handled by the Apple News, print, email, or JSON-LD
 * exporters.
 */
class Chart_Index {

	public const BLOCK_NAME = 'prc-chart-builder/chart-index';

	/**
	 * Chart statuses included in the workspace index.
	 */
	private const INCLUDED_STATUSES = array( 'publish', 'draft', 'future', 'pending', 'private' );

	/**
	 * Constructor.
	 *
	 * @param Loader $loader Plugin loader.
	 */
	public function __construct( $loader ) {
		$loader->add_action( 'init', $this, 'block_init' );
	}

	/**
	 * Register the block from metadata.
	 *
	 * @hook init
	 */
	public function block_init(): void {
		register_block_type_from_metadata( PRC_CHART_BUILDER_DIR . '/build/chart-index' );
	}

	/**
	 * Resolve all non-trashed chart posts from a workspace, in workspace order.
	 *
	 * @param int $workspace_id Workspace post ID.
	 * @return \WP_Post[]
	 */
	public static function get_workspace_charts( int $workspace_id ): array {
		if ( $workspace_id <= 0 || ! class_exists( '\PRC\Platform\Publish_Workflows\Workspaces' ) ) {
			return array();
		}

		$items = \PRC\Platform\Publish_Workflows\Workspaces::get_items( $workspace_id );

		$seen   = array();
		$charts = array();

		foreach ( $items as $item ) {
			if ( 'post' !== $item['type'] || $item['objectId'] <= 0 ) {
				continue;
			}

			$canonical_id = Synced_Chart::resolve_chart_ref( $item['objectId'] );
			if ( isset( $seen[ $canonical_id ] ) ) {
				continue;
			}

			$post = get_post( $canonical_id );
			if ( ! $post instanceof \WP_Post || Content_Type::$post_type !== $post->post_type ) {
				continue;
			}

			if ( ! in_array( $post->post_status, self::INCLUDED_STATUSES, true ) ) {
				continue;
			}

			$seen[ $canonical_id ] = true;
			$charts[]              = $post;
		}

		return $charts;
	}

	/**
	 * Stable heading anchor for a chart.
	 *
	 * Keyed on the chart post ID so links in Word documents survive renames.
	 *
	 * @param int $chart_id Canonical chart post ID.
	 * @return string
	 */
	public static function anchor_id( int $chart_id ): string {
		return 'chart-' . $chart_id;
	}

	/**
	 * Inline link icon for the heading copy-link control.
	 *
	 * @return string
	 */
	private static function link_icon_svg(): string {
		return '<svg class="wp-block-prc-chart-builder-chart-index__link-icon" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1 0 1.71-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z"/></svg>';
	}

	/**
	 * Render a chart post's blocks with refId context so unpublished charts
	 * also display for reviewers without a WordPress login.
	 *
	 * @param \WP_Post $chart Chart post.
	 * @return string
	 */
	private static function render_chart( \WP_Post $chart ): string {
		global $wp_embed;
		$content = $wp_embed->run_shortcode( $chart->post_content );
		$content = $wp_embed->autoembed( $content );

		$rendered = '';
		foreach ( parse_blocks( $content ) as $parsed_block ) {
			$rendered .= ( new \WP_Block(
				$parsed_block,
				array( 'refId' => (int) $chart->ID )
			) )->render();
		}

		return $rendered;
	}

	/**
	 * Render all charts in the selected workspace.
	 *
	 * @param array $attributes Block attributes.
	 * @return string
	 */
	public static function render_index( array $attributes ): string {
		$workspace_id = isset( $attributes['workspaceId'] ) ? (int) $attributes['workspaceId'] : 0;
		$show_heading = isset( $attributes['showHeadings'] ) ? (bool) $attributes['showHeadings'] : true;

		$charts = self::get_workspace_charts( $workspace_id );

		if ( empty( $charts ) ) {
			return '';
		}

		$sections = array();

		foreach ( $charts as $chart ) {
			$heading_html = '';
			if ( $show_heading ) {
				$title        = trim( get_the_title( $chart ) );
				$anchor_id    = self::anchor_id( $chart->ID );
				$heading_html = sprintf(
					'<div class="wp-block-prc-chart-builder-chart-index__heading-row"><h3 id="%1$s" class="wp-block-prc-chart-builder-chart-index__heading">%2$s</h3><a class="wp-block-prc-chart-builder-chart-index__link" href="#%1$s" aria-label="%3$s" title="%3$s">%4$s</a></div>',
					esc_attr( $anchor_id ),
					esc_html( '' !== $title ? $title : __( 'Untitled chart', 'prc-chart-builder' ) ),
					/* translators: %s: chart title */
					esc_attr( sprintf( __( 'Copy link to %s', 'prc-chart-builder' ), '' !== $title ? $title : __( 'untitled chart', 'prc-chart-builder' ) ) ),
					self::link_icon_svg()
				);
			}

			$sections[] = sprintf(
				'<section class="wp-block-prc-chart-builder-chart-index__item">%1$s%2$s</section>',
				$heading_html,
				self::render_chart( $chart )
			);
		}

		return sprintf(
			'<div %1$s>%2$s</div>',
			get_block_wrapper_attributes(),
			implode( '', $sections )
		);
	}
}
