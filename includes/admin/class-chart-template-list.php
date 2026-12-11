<?php
/**
 * Chart template DataViews admin list on the shared shell.
 *
 * @package PRC\Platform\Chart_Builder
 */

declare(strict_types=1);

namespace PRC\Platform\Chart_Builder;

use WP_Error;
use WP_Post;
use WP_REST_Request;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers the Templates list and enriches its rows, filters, and writes.
 *
 * The provider script is enqueued by Chart_List. This class owns the PHP side.
 */
class Chart_Template_List {

	/**
	 * Admin page slug for the DataViews list.
	 */
	public const PAGE_SLUG = 'prc-chart-builder-templates';

	/**
	 * Field id for the manual sort position.
	 */
	private const FIELD_MENU_ORDER = 'menuOrder';

	/**
	 * Constructor.
	 *
	 * @param Loader $loader The loader.
	 */
	public function __construct( $loader ) {
		$loader->add_action( 'prc_wp_admin_dataview_register_lists', $this, 'register_list' );
		$loader->add_action( 'prc_wp_admin_dataview_register_fields', $this, 'register_fields' );
		$loader->add_filter( 'prc_wp_admin_dataview_shape_row', $this, 'shape_row', 10, 3 );
		$loader->add_filter( 'prc_wp_admin_dataview_query_args', $this, 'query_args', 10, 3 );
		$loader->add_filter( 'prc_wp_admin_dataview_update_field', $this, 'update_field', 10, 5 );
	}

	/**
	 * Register the template list with the shared DataViews shell.
	 *
	 * @param object $lists Shared list registry.
	 */
	public function register_list( $lists ): void {
		if ( ! is_object( $lists ) || ! method_exists( $lists, 'register' ) ) {
			return;
		}

		$lists->register(
			array(
				'postType'   => Chart_Template_Post_Type::POST_TYPE,
				'pageSlug'   => self::PAGE_SLUG,
				'menuParent' => 'edit.php?post_type=' . Content_Type::$post_type,
				'menuTitle'  => __( 'Templates', 'prc-chart-builder' ),
				'pageTitle'  => __( 'Chart Templates', 'prc-chart-builder' ),
			)
		);
	}

	/**
	 * Declare the Templates list fields: the Charts fields minus the design
	 * slug, plus the manual order and the description.
	 *
	 * @hook prc_wp_admin_dataview_register_fields
	 *
	 * @param object $fields Entity Fields bridge.
	 */
	public function register_fields( $fields ): void {
		$fields->register(
			'prc-chart-builder',
			Chart_Template_Post_Type::POST_TYPE,
			array(
				array(
					'id'           => 'featuredImage',
					'enableHiding' => false,
				),
				array(
					'id'            => 'chartType',
					'label'         => __( 'Chart Type', 'prc-chart-builder' ),
					'elements'      => Chart_List::get_chart_type_elements(),
					'filterBy'      => array(
						'operators' => array( 'isAny', 'isNone' ),
						'isPrimary' => true,
					),
					'enableSorting' => false,
				),
				array(
					'id'            => 'modified',
					'type'          => 'datetime',
					'label'         => __( 'Last Modified', 'prc-chart-builder' ),
					'enableSorting' => true,
				),
				array(
					'id'            => self::FIELD_MENU_ORDER,
					'type'          => 'integer',
					'label'         => __( 'Order', 'prc-chart-builder' ),
					'enableSorting' => true,
				),
				array(
					'id'            => 'excerpt',
					'label'         => __( 'Description', 'prc-chart-builder' ),
					'readOnly'      => true,
					'enableSorting' => false,
				),
			),
			Chart_List::FIELD_MODULE
		);
	}

	/**
	 * Enrich rows with the stored preview and template summary fields.
	 *
	 * Only the captured thumbnail is used. A copied io URL would show another chart.
	 *
	 * @param array   $row       Row.
	 * @param WP_Post $post      Post.
	 * @param string  $post_type Post type.
	 * @return array
	 */
	public function shape_row( $row, $post, $post_type ) {
		if ( ! $post instanceof WP_Post || Chart_Template_Post_Type::POST_TYPE !== $post_type ) {
			return $row;
		}

		$thumbnail_id         = (int) get_post_thumbnail_id( $post->ID );
		$row['featuredImage'] = $thumbnail_id ? (string) wp_get_attachment_image_url( $thumbnail_id, 'medium' ) : '';
		if ( $thumbnail_id && '' === $row['featuredImage'] ) {
			$row['featuredImage'] = (string) wp_get_attachment_url( $thumbnail_id );
		}

		$chart_type_slug  = '';
		$chart_type_label = '';
		$terms            = wp_get_post_terms( $post->ID, Content_Type::$chart_type_taxonomy );
		if ( ! is_wp_error( $terms ) && ! empty( $terms ) ) {
			$chart_type_slug  = (string) $terms[0]->slug;
			$chart_type_label = (string) $terms[0]->name;
		}
		if ( '' === $chart_type_label && isset( Content_Type::$known_chart_types[ $chart_type_slug ] ) ) {
			$chart_type_label = Content_Type::$known_chart_types[ $chart_type_slug ];
		}

		$row['chartType']      = $chart_type_slug;
		$row['chartTypeLabel'] = $chart_type_label;
		$row['menuOrder']      = (int) $post->menu_order;
		$row['excerpt']        = (string) $post->post_excerpt;
		$row['modified']       = get_post_modified_time( 'c', true, $post );

		return $row;
	}

	/**
	 * Map the chart type filter and manual sort order.
	 *
	 * @param array           $query_args Query args.
	 * @param WP_REST_Request $request    Request.
	 * @param string          $post_type  Post type.
	 * @return array
	 */
	public function query_args( $query_args, $request, $post_type ) {
		if ( ! is_array( $query_args ) || Chart_Template_Post_Type::POST_TYPE !== $post_type || ! $request instanceof WP_REST_Request ) {
			return $query_args;
		}

		$slugs = array_values(
			array_filter(
				array_map( 'sanitize_title', explode( ',', (string) $request->get_param( 'chartType' ) ) )
			)
		);
		if ( ! empty( $slugs ) ) {
			$tax_query               = isset( $query_args['tax_query'] ) && is_array( $query_args['tax_query'] ) ? $query_args['tax_query'] : array();
			$tax_query[]             = array(
				'taxonomy' => Content_Type::$chart_type_taxonomy,
				'field'    => 'slug',
				'terms'    => $slugs,
				'operator' => 'IN',
			);
			$query_args['tax_query'] = $tax_query; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query -- Admin list filter on the chart type taxonomy; a paginated query for one screen.
		}

		if ( 'menu_order' === sanitize_key( (string) $request->get_param( 'orderby' ) ) ) {
			$direction             = 'ASC' === strtoupper( (string) $request->get_param( 'order' ) ) ? 'ASC' : 'DESC';
			$query_args['orderby'] = array(
				'menu_order' => $direction,
				'title'      => 'ASC',
			);
		}

		return $query_args;
	}

	/**
	 * Persist the manual sort position from the list.
	 *
	 * @param true|WP_Error|null $result    Prior result.
	 * @param int                $post_id   Post ID.
	 * @param string             $field     Field id.
	 * @param mixed              $value     Value.
	 * @param string             $post_type Post type.
	 * @return true|WP_Error|null
	 */
	public function update_field( $result, $post_id, $field, $value, $post_type ) {
		if ( null !== $result || Chart_Template_Post_Type::POST_TYPE !== $post_type || self::FIELD_MENU_ORDER !== $field ) {
			return $result;
		}

		if ( ! current_user_can( 'edit_post', (int) $post_id ) ) {
			return new WP_Error(
				'prc_chart_template_cannot_edit',
				__( 'Sorry, you are not allowed to edit this template.', 'prc-chart-builder' ),
				array( 'status' => 403 )
			);
		}

		$updated = wp_update_post(
			array(
				'ID'         => (int) $post_id,
				'menu_order' => (int) $value,
			),
			true
		);

		return is_wp_error( $updated ) ? $updated : true;
	}
}
