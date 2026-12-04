<?php
/**
 * Chart template custom post type.
 *
 * A chart template is a saved Controller block tree that the creation wizard
 * offers as a starting point. Templates replace the `wp_block` patterns the
 * wizard used to read, so they stay out of the global Pattern Library.
 *
 * @package PRC\Platform\Chart_Builder
 */

declare(strict_types=1);

namespace PRC\Platform\Chart_Builder;

use WP_Error;
use WP_REST_Request;

/**
 * Registers the `chart_template` post type, its capabilities, and its meta.
 */
class Chart_Template_Post_Type {

	/**
	 * Post type slug.
	 *
	 * @var string
	 */
	public const POST_TYPE = 'chart_template';

	/**
	 * Primitive capability that gates every write on templates.
	 *
	 * @var string
	 */
	public const CAPABILITY = 'manage_chart_templates';

	/**
	 * Meta key: the chart a template was saved from.
	 *
	 * @var string
	 */
	public const META_SOURCE_CHART_ID = '_source_chart_id';

	/**
	 * Meta key: the `wp_block` pattern a template was migrated from.
	 *
	 * @var string
	 */
	public const META_MIGRATED_FROM_PATTERN_ID = '_migrated_from_pattern_id';

	/**
	 * Core REST route prefix for templates.
	 *
	 * @var string
	 */
	private const REST_ROUTE_PREFIX = '/wp/v2/chart-templates';

	/**
	 * Constructor.
	 *
	 * @param Loader $loader The loader instance.
	 */
	public function __construct( $loader ) {
		$loader->add_action( 'init', $this, 'register_types' );
		$loader->add_action( 'init', $this, 'register_meta' );
		$loader->add_action( 'init', $this, 'register_shared_taxonomies', 11 );
		$loader->add_filter( 'prc_taxonomy_research-teams_post_types', $this, 'add_to_research_teams' );
		$loader->add_filter( 'rest_pre_dispatch', $this, 'restrict_rest_access', 10, 3 );
		$loader->add_filter( 'allowed_block_types_all', $this, 'restrict_allowed_blocks', 10, 2 );
		$loader->add_action( 'save_post_' . self::POST_TYPE, Content_Type::class, 'sync_chart_type_on_save', 10, 3 );
	}

	/**
	 * Labels for the post type.
	 *
	 * @return array<string, string>
	 */
	public static function get_labels(): array {
		return array(
			'name'                  => _x( 'Chart Templates', 'Post Type General Name', 'prc-chart-builder' ),
			'singular_name'         => _x( 'Chart Template', 'Post Type Singular Name', 'prc-chart-builder' ),
			'menu_name'             => __( 'Templates', 'prc-chart-builder' ),
			'all_items'             => __( 'Templates', 'prc-chart-builder' ),
			'add_new_item'          => __( 'Add New Chart Template', 'prc-chart-builder' ),
			'add_new'               => __( 'Add New', 'prc-chart-builder' ),
			'new_item'              => __( 'New Chart Template', 'prc-chart-builder' ),
			'edit_item'             => __( 'Edit Chart Template', 'prc-chart-builder' ),
			'update_item'           => __( 'Update Chart Template', 'prc-chart-builder' ),
			'view_item'             => __( 'View Chart Template', 'prc-chart-builder' ),
			'search_items'          => __( 'Search Chart Templates', 'prc-chart-builder' ),
			'not_found'             => __( 'No chart templates found', 'prc-chart-builder' ),
			'not_found_in_trash'    => __( 'No chart templates found in Trash', 'prc-chart-builder' ),
			'featured_image'        => __( 'Template Preview', 'prc-chart-builder' ),
			'set_featured_image'    => __( 'Set template preview', 'prc-chart-builder' ),
			'remove_featured_image' => __( 'Remove template preview', 'prc-chart-builder' ),
			'use_featured_image'    => __( 'Use as template preview', 'prc-chart-builder' ),
			'items_list'            => __( 'Chart templates list', 'prc-chart-builder' ),
			'items_list_navigation' => __( 'Chart templates list navigation', 'prc-chart-builder' ),
			'filter_items_list'     => __( 'Filter chart template list', 'prc-chart-builder' ),
		);
	}

	/**
	 * Register the post type.
	 *
	 * @hook init
	 */
	public function register_types(): void {
		$capability = self::CAPABILITY;

		$args = array(
			'label'               => __( 'Chart Template', 'prc-chart-builder' ),
			'description'         => __( 'Starting points offered in the chart creation wizard.', 'prc-chart-builder' ),
			'labels'              => self::get_labels(),
			'supports'            => array( 'title', 'editor', 'excerpt', 'author', 'thumbnail', 'custom-fields', 'revisions', 'page-attributes' ),
			'hierarchical'        => false,
			'public'              => false,
			'publicly_queryable'  => false,
			'exclude_from_search' => true,
			'has_archive'         => false,
			'show_ui'             => true,
			'show_in_menu'        => 'edit.php?post_type=' . Content_Type::$post_type,
			'show_in_admin_bar'   => false,
			'show_in_nav_menus'   => false,
			'show_in_rest'        => true,
			'rest_base'           => 'chart-templates',
			'can_export'          => true,
			'rewrite'             => false,
			'map_meta_cap'        => true,
			'capabilities'        => array(
				'edit_posts'             => $capability,
				'edit_others_posts'      => $capability,
				'edit_published_posts'   => $capability,
				'edit_private_posts'     => $capability,
				'publish_posts'          => $capability,
				'delete_posts'           => $capability,
				'delete_others_posts'    => $capability,
				'delete_published_posts' => $capability,
				'delete_private_posts'   => $capability,
				'read_private_posts'     => $capability,
				'create_posts'           => $capability,
			),
			'template'            => array(
				array(
					'prc-chart-builder/controller',
					array(
						'lock' => array(
							'move'   => true,
							'remove' => true,
						),
					),
				),
			),
		);

		register_post_type( self::POST_TYPE, $args );

		add_post_type_support( self::POST_TYPE, 'editor', array( 'notes' => true ) );

		if ( function_exists( 'wp_presence_post_room' ) ) {
			add_post_type_support( self::POST_TYPE, 'presence' );
		}
	}

	/**
	 * Register template meta.
	 *
	 * @hook init
	 */
	public function register_meta(): void {
		$auth = static function (): bool {
			return current_user_can( self::CAPABILITY );
		};

		register_post_meta(
			self::POST_TYPE,
			self::META_SOURCE_CHART_ID,
			array(
				'type'              => 'integer',
				'description'       => __( 'Chart the template was saved from. Zero when built from scratch.', 'prc-chart-builder' ),
				'single'            => true,
				'show_in_rest'      => true,
				'default'           => 0,
				'sanitize_callback' => 'absint',
				'auth_callback'     => $auth,
			)
		);

		register_post_meta(
			self::POST_TYPE,
			self::META_MIGRATED_FROM_PATTERN_ID,
			array(
				'type'              => 'integer',
				'description'       => __( 'The wp_block pattern this template was migrated from.', 'prc-chart-builder' ),
				'single'            => true,
				'show_in_rest'      => false,
				'default'           => 0,
				'sanitize_callback' => 'absint',
				'auth_callback'     => $auth,
			)
		);

		register_post_meta(
			self::POST_TYPE,
			'_chart_attributes_hash',
			array(
				'type'         => 'string',
				'description'  => __( 'MD5 hash of the rendering-relevant content at the last preview capture.', 'prc-chart-builder' ),
				'single'       => true,
				'show_in_rest' => false,
				'default'      => '',
			)
		);
	}

	/**
	 * Share the programmatic chart_type taxonomy with templates.
	 *
	 * @hook init
	 */
	public function register_shared_taxonomies(): void {
		register_taxonomy_for_object_type( Content_Type::$chart_type_taxonomy, self::POST_TYPE );
	}

	/**
	 * Tag templates by research area with the shared research-teams taxonomy.
	 *
	 * @hook prc_taxonomy_research-teams_post_types
	 *
	 * @param string[] $post_types Post types that use research-teams.
	 * @return string[]
	 */
	public function add_to_research_teams( $post_types ): array {
		$post_types   = is_array( $post_types ) ? $post_types : array();
		$post_types[] = self::POST_TYPE;

		return array_values( array_unique( $post_types ) );
	}

	/**
	 * Close the core REST routes to readers who cannot edit posts.
	 *
	 * Core serves published posts of a non-public post type to anyone. Templates
	 * hold unreleased chart drafts, so the routes need a signed-in editor.
	 *
	 * @hook rest_pre_dispatch
	 *
	 * @param mixed           $result  Short-circuit value.
	 * @param \WP_REST_Server $server  REST server.
	 * @param WP_REST_Request $request Request.
	 * @return mixed
	 */
	public function restrict_rest_access( $result, $server, $request ) {
		unset( $server );

		if ( ! $request instanceof WP_REST_Request || 0 !== strpos( $request->get_route(), self::REST_ROUTE_PREFIX ) ) {
			return $result;
		}

		if ( current_user_can( 'edit_posts' ) ) {
			return $result;
		}

		return new WP_Error(
			'rest_forbidden',
			__( 'Sorry, you are not allowed to read chart templates.', 'prc-chart-builder' ),
			array( 'status' => is_user_logged_in() ? 403 : 401 )
		);
	}

	/**
	 * Use the chart CPT block allow list in the template editor.
	 *
	 * @hook allowed_block_types_all
	 *
	 * @param bool|string[]            $allowed_block_types Allowed block types.
	 * @param \WP_Block_Editor_Context $editor_context      Block editor context.
	 * @return bool|string[]
	 */
	public function restrict_allowed_blocks( $allowed_block_types, $editor_context ) {
		if ( ! isset( $editor_context->post ) || self::POST_TYPE !== $editor_context->post->post_type ) {
			return $allowed_block_types;
		}

		/** This filter is documented in class-content-type.php. */
		return apply_filters( 'prc_chart_builder_chart_cpt_allowed_blocks', Content_Type::CHART_CPT_ALLOWED_BLOCKS );
	}
}
