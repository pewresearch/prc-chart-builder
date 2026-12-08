<?php
/**
 * Content Type class for Chart Builder.
 *
 * @package PRC\Platform\Chart_Builder
 */

namespace PRC\Platform\Chart_Builder;

/**
 * Content Type class for Chart Builder.
 */
class Content_Type {
	/**
	 * The post type slug.
	 *
	 * @var string
	 */
	public static $post_type = 'chart';
	/**
	 * The menu icon.
	 *
	 * @var string
	 */
	public static $menu_icon = 'dashicons-chart-area';

	/**
	 * The chart_type taxonomy slug.
	 *
	 * @var string
	 */
	public static $chart_type_taxonomy = 'chart_type';

	/**
	 * Blocks allowed in the chart CPT editor.
	 *
	 * Chart Builder blocks, plus the freeform inners a chart contains
	 * (group, paragraph, image, and so on). Unrelated blocks, such as
	 * quote or gallery, are left out. Other post types are not filtered.
	 *
	 * The post root is narrower than this list. chart-cpt-root-inserter.js
	 * only allows the Controller there, so a click under the wizard cannot
	 * start a paragraph. core/block stays in this list only so charts that
	 * already embed a pattern stay valid. Remove it once
	 * `wp prc chart-templates verify` reports no such charts.
	 *
	 * @var string[]
	 */
	const CHART_CPT_ALLOWED_BLOCKS = array(
		'prc-chart-builder/controller',
		'prc-chart-builder/chart',
		'prc-block/table',
		'core/block',
		'core/group',
		'core/paragraph',
		'core/heading',
		'core/image',
		'core/list',
		'core/list-item',
		'core/html',
		'core/spacer',
		'core/separator',
	);

	/**
	 * The constructor.
	 *
	 * @param mixed $loader The loader object.
	 */
	public function __construct( $loader ) {
		$loader->add_action( 'init', $this, 'register_types' );
		$loader->add_action( 'init', $this, 'register_revisions_support', 11 );
		$loader->add_action( 'init', $this, 'register_chart_meta' );
		$loader->add_action( 'save_post_' . self::$post_type, Canonical_Parent::class, 'sanitize_meta_on_save', 10, 3 );
		$loader->add_action( 'init', $this, 'register_chart_type_taxonomy' );
		$loader->add_action( 'init', $this, 'register_export_endpoint' );
		$loader->add_action( 'save_post_' . self::$post_type, self::class, 'sync_chart_type_on_save', 10, 3 );
		$loader->add_filter( 'prc_platform_post_publish_pipeline_post_types', $this, 'opt_into_publish_pipeline' );
		$loader->add_filter( 'oembed_response_data', $this, 'modify_oembed_response', 10, 4 );
		$loader->add_filter( 'manage_' . self::$post_type . '_posts_columns', $this, 'add_design_slug_column' );
		$loader->add_action( 'manage_' . self::$post_type . '_posts_custom_column', $this, 'render_design_slug_column', 10, 2 );
		$loader->add_filter( 'manage_edit-' . self::$post_type . '_sortable_columns', $this, 'make_design_slug_sortable' );
		$loader->add_action( 'pre_get_posts', $this, 'make_design_slug_searchable' );
		$loader->add_filter( 'rest_' . self::$post_type . '_query', $this, 'make_design_slug_rest_searchable', 10, 2 );
		$loader->add_filter( 'rest_' . self::$post_type . '_query', $this, 'filter_by_chart_type', 10, 2 );
		$loader->add_action( 'admin_enqueue_scripts', $this, 'dequeue_ai_scripts', 20 );
		$loader->add_filter( 'allowed_block_types_all', $this, 'restrict_chart_cpt_blocks', 10, 2 );
		$loader->add_action( 'rest_api_init', $this, 'register_chart_rest_fields' );
		$loader->add_filter( 'wp_insert_post_data', $this, 'sync_post_title_from_chart_metadata', 10, 4 );
	}

	/**
	 * Known chart type slugs, matching the chartType attribute values set by block variations.
	 *
	 * @var array
	 */
	public static $known_chart_types = array(
		'area'                   => 'Area',
		'bar'                    => 'Bar',
		'column'                 => 'Column',
		'diverging-bar'          => 'Diverging Bar',
		'diverging-column'       => 'Diverging Column',
		'dot-plot'               => 'Dot Plot',
		'exploded-bar'           => 'Exploded Bar',
		'freeform'               => 'Freeform',
		'line'                   => 'Line',
		'map-usa'                => 'USA Map',
		'map-usa-block'          => 'USA Block Map',
		'map-usa-county'         => 'USA County Map',
		'map-usa-cbsa'           => 'USA CBSA Map',
		'map-usa-hex'            => 'USA Hex Map',
		'map-world'              => 'World Map',
		'map-world-orthographic' => 'World Globe Map',
		'marimekko'              => 'Marimekko',
		'pie'                    => 'Pie',
		'sankey'                 => 'Sankey',
		'scatter'                => 'Scatter Plot',
		'bee-swarm'              => 'Beeswarm',
		'small-multiples'        => 'Small Multiples',
		'stacked-area'           => 'Stacked Area',
		'stacked-bar'            => 'Stacked Bar',
		'stacked-column'         => 'Stacked Column',
		'treemap'                => 'Treemap',
		'waffle'                 => 'Waffle',
		'hemicycle'              => 'Hemicycle',
		'heat-map-table'         => 'Heat Map Table',
	);

	/**
	 * Register the chart_type taxonomy.
	 *
	 * This taxonomy is managed programmatically — terms are set on save via sync_chart_type_on_save()
	 * and should not be manually edited by users. It exists solely to enable efficient server-side
	 * filtering in the REST API (e.g., /wp/v2/chart?chart_type=bar).
	 *
	 * @hook init
	 */
	public function register_chart_type_taxonomy() {
		$labels = array(
			'name'          => _x( 'Chart Types', 'Taxonomy General Name', 'prc-chart-builder' ),
			'singular_name' => _x( 'Chart Type', 'Taxonomy Singular Name', 'prc-chart-builder' ),
		);

		$args = array(
			'labels'            => $labels,
			'hierarchical'      => false,
			'public'            => false,
			'show_ui'           => false,
			'show_admin_column' => false,
			'show_in_nav_menus' => false,
			'show_in_rest'      => true,
			'rest_base'         => self::$chart_type_taxonomy,
			'rewrite'           => false,
		);

		register_taxonomy( self::$chart_type_taxonomy, self::$post_type, $args );
	}

	/**
	 * Extract the chartType attribute from a chart post's block content and sync it
	 * to the chart_type taxonomy. Called on save_post_chart.
	 *
	 * @hook save_post_chart
	 *
	 * @param int      $post_id The post ID.
	 * @param \WP_Post $post    The post object.
	 * @param bool     $update  Whether this is an existing post being updated.
	 */
	public static function sync_chart_type_on_save( $post_id, $post, $update ) {
		unset( $update );

		// Skip autosaves, revisions, and trashed posts.
		if ( wp_is_post_autosave( $post_id ) || wp_is_post_revision( $post_id ) ) {
			return;
		}
		if ( 'trash' === $post->post_status ) {
			return;
		}
		if ( empty( $post->post_content ) ) {
			return;
		}

		$chart_type = self::extract_chart_type_from_content( $post->post_content );

		if ( ! $chart_type ) {
			return;
		}

		// Ensure the term exists before assigning.
		if ( ! get_term_by( 'slug', $chart_type, self::$chart_type_taxonomy ) ) {
			$label = self::$known_chart_types[ $chart_type ] ?? ucfirst( str_replace( '-', ' ', $chart_type ) );
			wp_insert_term( $label, self::$chart_type_taxonomy, array( 'slug' => $chart_type ) );
		}

		wp_set_object_terms( $post_id, $chart_type, self::$chart_type_taxonomy );
	}

	/**
	 * Parse block content to extract the chartType attribute from the controller block.
	 *
	 * @param string $post_content Raw post content.
	 * @return string|null The chartType slug, or null if not found.
	 */
	public static function extract_chart_type_from_content( $post_content ) {
		// The canonical chart type source depends on block vintage:
		//
		// v2 (prc-chart-builder/*):
		// - prc-chart-builder/chart  → layout.type (canonical, typed in block.json)
		// - prc-chart-builder/controller → chartType (convenience duplicate)
		//
		// v1 / legacy (prc-block/*):
		// - prc-block/chart-builder → chartType (inner block, self-closing)
		//
		// Fast path: skip entirely if no recognisable chart block is present.
		$has_new    = false !== strpos( $post_content, 'prc-chart-builder/controller' );
		$has_legacy = false !== strpos( $post_content, 'prc-block/chart-builder' );

		if ( ! $has_new && ! $has_legacy ) {
			return null;
		}

		// v2: parse blocks to extract layout.type from the inner chart block.
		// Uses parse_blocks() because the chart block's JSON is deeply nested.
		if ( $has_new ) {
			$chart_type = self::extract_chart_type_from_parsed_blocks( parse_blocks( $post_content ) );
			if ( $chart_type ) {
				return sanitize_title( $chart_type );
			}
		}

		// v1 / legacy fallback: chartType on the inner prc-block/chart-builder (self-closing).
		if ( $has_legacy ) {
			$pattern = '/<!--\s*wp:prc-block\/chart-builder\s+(\{(?:[^{}]|\{[^{}]*\})*\})\s*\/-->/';
			if ( preg_match( $pattern, $post_content, $matches ) ) {
				$attrs = json_decode( $matches[1], true );
				if ( JSON_ERROR_NONE === json_last_error() && ! empty( $attrs['chartType'] ) ) {
					return sanitize_title( $attrs['chartType'] );
				}
			}
		}

		return null;
	}

	/**
	 * Walk parsed blocks to find the chart type from the canonical sources.
	 *
	 * Checks prc-chart-builder/chart → layout.type first, then falls back
	 * to prc-chart-builder/controller → chartType.
	 *
	 * @param array $blocks Parsed block array from parse_blocks().
	 * @return string|null Chart type slug or null.
	 */
	private static function extract_chart_type_from_parsed_blocks( $blocks ) {
		foreach ( $blocks as $block ) {
			// Canonical: layout.type on the inner chart block.
			if ( 'prc-chart-builder/chart' === $block['blockName'] ) {
				$type = $block['attrs']['layout']['type'] ?? null;
				if ( $type ) {
					return $type;
				}
			}

			// Fallback: chartType on the controller.
			if ( 'prc-chart-builder/controller' === $block['blockName'] ) {
				if ( ! empty( $block['attrs']['chartType'] ) ) {
					return $block['attrs']['chartType'];
				}
			}

			// Recurse into inner blocks.
			if ( ! empty( $block['innerBlocks'] ) ) {
				$found = self::extract_chart_type_from_parsed_blocks( $block['innerBlocks'] );
				if ( $found ) {
					return $found;
				}
			}
		}

		return null;
	}

	/**
	 * Add the chart post type to the post publish pipeline.
	 *
	 * @hook prc_platform_post_publish_pipeline_post_types
	 *
	 * @param array $post_types The allowed post types.
	 * @return array
	 */
	public function opt_into_publish_pipeline( $post_types ) {
		$post_types[] = self::$post_type;
		return $post_types;
	}

	/**
	 * Register the /export/ rewrite endpoint on chart post permalinks.
	 *
	 * Creates URLs like /chart/my-chart-slug/export/ which are intercepted
	 * by Chart_Export_Endpoint to render a minimal page for screenshot capture.
	 *
	 * @hook init
	 */
	public function register_export_endpoint() {
		add_rewrite_endpoint( 'export', EP_PERMALINK );
	}

	/**
	 * Get the labels for the post type.
	 *
	 * @return array
	 */
	public static function get_labels() {
		return array(
			'name'                  => _x( 'Charts', 'Post Type General Name', 'prc-chart-builder' ),
			'singular_name'         => _x( 'Chart', 'Post Type Singular Name', 'prc-chart-builder' ),
			'menu_name'             => __( 'Charts', 'prc-chart-builder' ),
			'name_admin_bar'        => __( 'Chart', 'prc-chart-builder' ),
			'archives'              => __( 'Chart Archives', 'prc-chart-builder' ),
			'parent_item_colon'     => __( 'Parent Chart:', 'prc-chart-builder' ),
			'all_items'             => __( 'All Charts', 'prc-chart-builder' ),
			'add_new_item'          => __( 'Add New Chart', 'prc-chart-builder' ),
			'add_new'               => __( 'Add New', 'prc-chart-builder' ),
			'new_item'              => __( 'New Chart', 'prc-chart-builder' ),
			'edit_item'             => __( 'Edit Chart', 'prc-chart-builder' ),
			'update_item'           => __( 'Update Chart', 'prc-chart-builder' ),
			'view_item'             => __( 'View Chart', 'prc-chart-builder' ),
			'search_items'          => __( 'Search Charts', 'prc-chart-builder' ),
			'not_found'             => __( 'Not found', 'prc-chart-builder' ),
			'not_found_in_trash'    => __( 'Not found in Trash', 'prc-chart-builder' ),
			'featured_image'        => __( 'Chart Thumbnail', 'prc-chart-builder' ),
			'set_featured_image'    => __( 'Set chart thumbnail', 'prc-chart-builder' ),
			'remove_featured_image' => __( 'Remove chart thumbnail', 'prc-chart-builder' ),
			'use_featured_image'    => __( 'Use as chart thumbnail', 'prc-chart-builder' ),
			'insert_into_item'      => __( 'Insert into Chart', 'prc-chart-builder' ),
			'uploaded_to_this_item' => __( 'Uploaded to this Chart', 'prc-chart-builder' ),
			'items_list'            => __( 'Charts list', 'prc-chart-builder' ),
			'items_list_navigation' => __( 'Charts list navigation', 'prc-chart-builder' ),
			'filter_items_list'     => __( 'Filter Chart list', 'prc-chart-builder' ),
		);
	}

	/**
	 * Register the post type.
	 */
	public function register_types() {
		$rewrite = array(
			'slug'  => 'chart',
			'pages' => false,
		);
		$args    = array(
			'label'               => __( 'Chart', 'prc-chart-builder' ),
			'description'         => __( 'A store for chart blocks. This post type allows you to save a chart once and update everywhere it is used.', 'prc-chart-builder' ),
			'labels'              => self::get_labels(),
			// `title` stays supported so the REST `title` field keeps working. The
			// native editor field is hidden in the chart wizard stylesheet.
			'supports'            => array( 'title', 'editor', 'author', 'thumbnail', 'custom-fields', 'revisions', 'prc-datasets', 'prc-publish-workflows' ),
			'taxonomies'          => array( 'category', 'research-teams' ),
			'hierarchical'        => false,
			'public'              => true,
			'show_ui'             => true,
			'show_in_menu'        => true,
			'menu_icon'           => self::$menu_icon,
			'menu_position'       => 10,
			'show_in_admin_bar'   => true,
			'show_in_nav_menus'   => true,
			'show_in_rest'        => true,
			'can_export'          => true,
			'has_archive'         => 'charts',
			'exclude_from_search' => false,
			'publicly_queryable'  => true,
			'rewrite'             => $rewrite,
			'capability_type'     => 'post',
			// Seed a Controller; lock move/remove on that block, not the CPT
			// template_lock.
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

		register_post_type( self::$post_type, $args );

		// Boolean `editor` support does not enable block notes. Replace it
		// with the notes flag so the review step can open the note composer.
		// `post_type_supports( 'chart', 'editor' )` stays true.
		add_post_type_support( self::$post_type, 'editor', array( 'notes' => true ) );

		// Opt the chart CPT into the Presence API so Heartbeat tracks who is editing a chart.
		// This enables the synced-chart block to display a lock banner when another user
		// has the chart CPT open for direct editing.
		if ( function_exists( 'wp_presence_post_room' ) ) {
			add_post_type_support( self::$post_type, 'presence' );
		}
	}

	/**
	 * Restrict the chart CPT inserter to Controller + known chart inners.
	 *
	 * @hook allowed_block_types_all
	 *
	 * @param bool|string[]            $allowed_block_types Allowed block types.
	 * @param \WP_Block_Editor_Context $editor_context      Block editor context.
	 * @return bool|string[]
	 */
	public function restrict_chart_cpt_blocks( $allowed_block_types, $editor_context ) {
		if (
			! isset( $editor_context->post )
			|| self::$post_type !== $editor_context->post->post_type
		) {
			return $allowed_block_types;
		}

		/**
		 * Filter the allowed block list for chart CPT posts.
		 *
		 * @param string[] $blocks Default allowed block names.
		 */
		return apply_filters( 'prc_chart_builder_chart_cpt_allowed_blocks', self::CHART_CPT_ALLOWED_BLOCKS );
	}

	/**
	 * Opt the chart CPT into prc-revisions for future revision (fork/merge) workflow.
	 *
	 * Registered after the CPT on init priority 11 so prc-revisions can discover
	 * the chart post type when registering fork meta.
	 *
	 * @hook init 11
	 */
	public function register_revisions_support() {
		add_post_type_support( self::$post_type, 'prc-revisions' );
	}

	/**
	 * Register REST fields for the chart post type.
	 *
	 * @hook rest_api_init
	 */
	public function register_chart_rest_fields() {
		register_rest_field(
			self::$post_type,
			'prc_chart_card',
			array(
				'get_callback' => array( $this, 'get_prc_chart_card_field' ),
				'schema'       => array(
					'description' => __( 'Summary card data for the chart library gallery.', 'prc-chart-builder' ),
					'type'        => 'object',
					'context'     => array( 'edit', 'view' ),
					'readonly'    => true,
					'properties'  => array(
						'thumbnailUrl'   => array( 'type' => 'string' ),
						'squareUrl'      => array( 'type' => 'string' ),
						'chartType'      => array( 'type' => 'string' ),
						'chartTypeLabel' => array( 'type' => 'string' ),
						'authorName'     => array( 'type' => 'string' ),
						'designSlug'     => array( 'type' => 'string' ),
					),
				),
			)
		);
	}

	/**
	 * REST field callback: lightweight card payload for the chart library DataView.
	 *
	 * @param array $post REST post array.
	 * @return array
	 */
	public function get_prc_chart_card_field( array $post ): array {
		$post_id = (int) ( $post['id'] ?? 0 );
		if ( $post_id <= 0 ) {
			return $this->empty_chart_card();
		}

		$static_urls = Chart_Static_Images::resolve_static_image_urls( $post_id );

		$chart_type_slug  = '';
		$chart_type_label = '';
		$terms            = wp_get_post_terms( $post_id, self::$chart_type_taxonomy, array( 'fields' => 'all' ) );
		if ( ! is_wp_error( $terms ) && ! empty( $terms ) ) {
			$chart_type_slug  = (string) $terms[0]->slug;
			$chart_type_label = (string) $terms[0]->name;
		}

		if ( '' === $chart_type_label && isset( self::$known_chart_types[ $chart_type_slug ] ) ) {
			$chart_type_label = self::$known_chart_types[ $chart_type_slug ];
		}

		$author_name = '';
		$author_id   = (int) get_post_field( 'post_author', $post_id );
		if ( $author_id > 0 ) {
			$user = get_userdata( $author_id );
			if ( $user ) {
				$author_name = (string) $user->display_name;
			}
		}

		return array(
			'thumbnailUrl'   => $static_urls['thumbnailUrl'],
			'squareUrl'      => $static_urls['squareUrl'],
			'chartType'      => $chart_type_slug,
			'chartTypeLabel' => $chart_type_label,
			'authorName'     => $author_name,
			'designSlug'     => (string) get_post_meta( $post_id, 'design_slug', true ),
		);
	}

	/**
	 * Empty chart card payload.
	 *
	 * @return array
	 */
	private function empty_chart_card(): array {
		return array(
			'thumbnailUrl'   => '',
			'squareUrl'      => '',
			'chartType'      => '',
			'chartTypeLabel' => '',
			'authorName'     => '',
			'designSlug'     => '',
		);
	}

	/**
	 * Register custom meta fields for the chart post type.
	 */
	public function register_chart_meta() {
		register_post_meta(
			self::$post_type,
			'design_slug',
			array(
				'type'              => 'string',
				'description'       => __( 'Design slug used by the design team for chart naming conventions.', 'prc-chart-builder' ),
				'single'            => true,
				'show_in_rest'      => true,
				'sanitize_callback' => 'sanitize_text_field',
				'auth_callback'     => function () {
					return current_user_can( 'edit_posts' );
				},
			)
		);

		register_post_meta(
			self::$post_type,
			'_chart_attributes_hash',
			array(
				'type'         => 'string',
				'description'  => __( 'MD5 hash of chart-affecting block attributes at time of last PNG generation.', 'prc-chart-builder' ),
				'single'       => true,
				'show_in_rest' => false,
				'default'      => '',
			)
		);

		register_post_meta(
			self::$post_type,
			Canonical_Parent::$meta_key,
			array(
				'type'              => 'integer',
				'description'       => __( 'Post ID of the article that should be treated as the canonical parent for this chart.', 'prc-chart-builder' ),
				'single'            => true,
				'show_in_rest'      => true,
				'default'           => 0,
				'sanitize_callback' => 'absint',
				'auth_callback'     => function () {
					return current_user_can( 'edit_posts' );
				},
			)
		);
	}

	/**
	 * Add Design Slug column to the admin list table.
	 *
	 * @hook manage_chart_posts_columns
	 *
	 * @param array $columns The existing columns.
	 * @return array The modified columns.
	 */
	public function add_design_slug_column( $columns ) {
		// Insert the Design Slug column after the title column.
		$new_columns = array();
		foreach ( $columns as $key => $value ) {
			$new_columns[ $key ] = $value;
			if ( 'title' === $key ) {
				$new_columns['design_slug'] = __( 'Design Slug', 'prc-chart-builder' );
			}
		}
		return $new_columns;
	}

	/**
	 * Render the Design Slug column content.
	 *
	 * @hook manage_chart_posts_custom_column
	 *
	 * @param string $column The column name.
	 * @param int    $post_id The post ID.
	 */
	public function render_design_slug_column( $column, $post_id ) {
		if ( 'design_slug' === $column ) {
			$design_slug = get_post_meta( $post_id, 'design_slug', true );
			if ( ! empty( $design_slug ) ) {
				echo esc_html( $design_slug );
			} else {
				echo '<span style="color: #999;">—</span>';
			}
		}
	}

	/**
	 * Make the Design Slug column sortable.
	 *
	 * @hook manage_edit-chart_sortable_columns
	 *
	 * @param array $columns The sortable columns.
	 * @return array The modified sortable columns.
	 */
	public function make_design_slug_sortable( $columns ) {
		$columns['design_slug'] = 'design_slug';
		return $columns;
	}

	/**
	 * Make the design slug meta field searchable in the admin and REST API.
	 *
	 * @hook pre_get_posts
	 *
	 * @param WP_Query $query The WordPress query object.
	 */
	public function make_design_slug_searchable( $query ) {
		// Classic admin list and REST /wp/v2/chart searches AND design_slug
		// and clear `s`. DataViews list search must keep `s` (title) and OR
		// design_slug in Chart_List::search_or_design_slug.
		if ( $query instanceof \WP_Query && ! empty( $query->get( 'prc_wp_admin_dataview' ) ) ) {
			return;
		}

		$is_admin_search = is_admin() && $query->is_search() && $query->is_main_query();
		$is_rest_search  = defined( 'REST_REQUEST' ) && REST_REQUEST && $query->is_search();

		if ( ! $is_admin_search && ! $is_rest_search ) {
			return;
		}

		// Only apply to chart post type queries.
		$post_type = $query->get( 'post_type' );
		if ( self::$post_type !== $post_type ) {
			return;
		}

		// Get the search term.
		$search_term = $query->get( 's' );
		if ( empty( $search_term ) ) {
			return;
		}

		// Add meta query to search design_slug field.
		$meta_query = $query->get( 'meta_query' );
		if ( empty( $meta_query ) ) {
			$meta_query = array();
		}

		// Add design slug to the search.
		$meta_query[] = array(
			'key'     => 'design_slug',
			'value'   => $search_term,
			'compare' => 'LIKE',
		);

		$query->set( 'meta_query', $meta_query );

		$query->set( 's', '' );
	}

	/**
	 * Make the design slug meta field searchable via REST API.
	 *
	 * This enables searching by design_slug when using WPEntitySearch component
	 * or any REST API query that searches for charts.
	 *
	 * @hook rest_chart_query
	 *
	 * @param array            $args    Array of arguments for WP_Query.
	 * @param \WP_REST_Request $request The REST API request.
	 * @return array Modified query arguments.
	 */
	public function make_design_slug_rest_searchable( $args, $request ) {
		// WP REST maps ?search= into $args['s']; the request param is `search`, not `s`.
		$search = '';
		if ( ! empty( $args['s'] ) ) {
			$search = (string) $args['s'];
		} elseif ( $request instanceof \WP_REST_Request ) {
			$search = (string) $request->get_param( 'search' );
		}
		if ( '' === $search ) {
			return $args;
		}

		// Add meta query to search design_slug field.
		if ( ! isset( $args['meta_query'] ) ) {
			$args['meta_query'] = array(); // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- REST search for the design slug runs in the editor only, not on the front end.
		}

		$args['meta_query'][] = array(
			'key'     => 'design_slug',
			'value'   => $search,
			'compare' => 'LIKE',
		);

		// Clear the standard search to only search meta.
		$args['s'] = '';

		return $args;
	}

	/**
	 * When no explicit chart_type filter is applied in admin context, require that
	 * a chart_type term EXISTS so vestigial/legacy posts are excluded from the gallery.
	 *
	 * Specific chart_type filtering (e.g. ?chart_type_slug=bar) is handled natively by
	 * the WordPress REST API because the taxonomy has show_in_rest=true.
	 *
	 * @hook rest_chart_query
	 *
	 * @param array            $args    Array of arguments for WP_Query.
	 * @param \WP_REST_Request $request The REST API request.
	 * @return array Modified query arguments.
	 */
	public function filter_by_chart_type( $args, $request ) {
		if ( 'edit' !== $request->get_param( 'context' ) ) {
			return $args;
		}

		// If WP already added a chart_type tax_query (from the native param), skip the EXISTS fallback.
		if ( ! empty( $args['tax_query'] ) ) {
			foreach ( $args['tax_query'] as $clause ) {
				if ( is_array( $clause ) && isset( $clause['taxonomy'] ) && self::$chart_type_taxonomy === $clause['taxonomy'] ) {
					return $args;
				}
			}
		}

		if ( ! isset( $args['tax_query'] ) ) {
			$args['tax_query'] = array(); // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query -- Edit-context REST filter for the chart library; the front end never runs it.
		}

		$args['tax_query'][] = array(
			'taxonomy' => self::$chart_type_taxonomy,
			'operator' => 'EXISTS',
		);

		return $args;
	}

	/**
	 * Modify the oEmbed response.
	 *
	 * @hook oembed_response_data
	 *
	 * @param mixed $data The oEmbed data.
	 * @param mixed $post The post object.
	 * @param mixed $width The width.
	 * @param mixed $height The height.
	 * @return mixed The modified data.
	 */
	public function modify_oembed_response( $data, $post, $width, $height ) {
		unset( $width, $height );

		// Doing a little bit of checking here to make sure we're only modifying the oEmbed response for the chart post type.
		if ( ! is_object( $post ) || ! isset( $post->post_type ) || self::$post_type !== $post->post_type ) {
			return $data;
		}

		$data['type'] = 'rich';
		return $data;
	}

	/**
	 * When a chart's metadata title is set or changed, store that text as the post title.
	 *
	 * Chart templates follow the same rule as charts.
	 *
	 * A save that leaves the chart title unchanged does not rewrite the post title,
	 * so existing charts stay as they are until an editor changes the chart title.
	 * An insert that already names its post keeps that title, so duplicates keep
	 * their own title.
	 * Revisions and autosaves use the revision post type and are skipped.
	 *
	 * @hook wp_insert_post_data
	 *
	 * @param array $data                Slashed post data about to be written.
	 * @param array $postarr             Slashed sanitized post data.
	 * @param array $unsanitized_postarr Unused. Required by the filter signature.
	 * @param bool  $update              Whether this updates an existing post.
	 * @return array
	 */
	public function sync_post_title_from_chart_metadata( $data, $postarr, $unsanitized_postarr, $update ) {
		unset( $unsanitized_postarr );

		$post_type = isset( $data['post_type'] ) ? (string) $data['post_type'] : '';
		if ( ! in_array( $post_type, array( self::$post_type, Chart_Template_Post_Type::POST_TYPE ), true ) ) {
			return $data;
		}

		$next_title = self::chart_metadata_title_from_content( wp_unslash( (string) ( $data['post_content'] ?? '' ) ) );
		if ( null === $next_title ) {
			return $data;
		}

		$previous_title = null;
		if ( $update ) {
			$post_id  = isset( $postarr['ID'] ) ? (int) $postarr['ID'] : 0;
			$previous = $post_id > 0 ? get_post( $post_id ) : null;
			if ( $previous instanceof \WP_Post ) {
				$previous_title = self::chart_metadata_title_from_content( $previous->post_content );
			}
			if ( $previous_title === $next_title ) {
				return $data;
			}
		} elseif ( '' !== trim( wp_unslash( (string) ( $data['post_title'] ?? '' ) ) ) ) {
			return $data;
		}

		if ( '' === $next_title && ( null === $previous_title || '' === $previous_title ) ) {
			return $data;
		}

		$data['post_title'] = wp_slash( sanitize_text_field( $next_title ) );
		return $data;
	}

	/**
	 * Plain text of the first chart block's metadata title.
	 *
	 * @param string $post_content Raw post content.
	 * @return string|null Plain title, an empty string when the title is blank, or null when no chart title is stored.
	 */
	public static function chart_metadata_title_from_content( $post_content ) {
		if ( ! is_string( $post_content ) || false === strpos( $post_content, 'prc-chart-builder/chart' ) ) {
			return null;
		}

		return self::chart_metadata_title_from_blocks( parse_blocks( $post_content ) );
	}

	/**
	 * Walk parsed blocks for the first chart metadata title.
	 *
	 * @param array $blocks Parsed blocks.
	 * @return string|null
	 */
	private static function chart_metadata_title_from_blocks( $blocks ) {
		foreach ( $blocks as $block ) {
			if ( ! is_array( $block ) ) {
				continue;
			}

			if ( 'prc-chart-builder/chart' === ( $block['blockName'] ?? '' ) ) {
				$attrs    = is_array( $block['attrs'] ?? null ) ? $block['attrs'] : array();
				$metadata = $attrs['metadata'] ?? null;
				if ( is_array( $metadata ) && array_key_exists( 'title', $metadata ) ) {
					return self::plain_chart_title( (string) $metadata['title'] );
				}
				// Stored v1 markup keeps the headline on metaTitle. Match the
				// migrate_attributes_v1_to_v2() fallback so an unchanged editor
				// migration does not look like a title change. Skip v2 blocks:
				// Gutenberg omits default metadata, which is not a v1 title.
				if (
					! is_array( $metadata )
					&& ( ! isset( $attrs['_version'] ) || 'v2' !== $attrs['_version'] )
				) {
					return self::plain_chart_title( (string) ( $attrs['metaTitle'] ?? 'Title' ) );
				}
			}

			if ( ! empty( $block['innerBlocks'] ) && is_array( $block['innerBlocks'] ) ) {
				$found = self::chart_metadata_title_from_blocks( $block['innerBlocks'] );
				if ( null !== $found ) {
					return $found;
				}
			}
		}

		return null;
	}

	/**
	 * Strip inline markup from a chart title so the post title is plain text.
	 *
	 * @param string $raw Chart metadata title.
	 * @return string
	 */
	private static function plain_chart_title( $raw ) {
		$text = html_entity_decode( wp_strip_all_tags( $raw ), ENT_QUOTES, 'UTF-8' );
		$text = preg_replace( '/\s+/u', ' ', $text );
		return trim( is_string( $text ) ? $text : '' );
	}

	/**
	 * Dequeue the AI scripts on the chart editor screen.
	 *
	 * @hook admin_enqueue_scripts 20
	 *
	 * @param string $hook_suffix The current admin page hook suffix.
	 */
	public function dequeue_ai_scripts( string $hook_suffix ): void {
		if ( 'post.php' !== $hook_suffix && 'post-new.php' !== $hook_suffix ) {
			return;
		}
		$screen = get_current_screen();
		if ( $screen && self::$post_type === $screen->post_type ) {
			wp_dequeue_script( 'ai_summarization' );
			wp_dequeue_style( 'ai_summarization' );
			wp_dequeue_script( 'ai_review_notes' );
			wp_dequeue_style( 'ai_review_notes' );
		}
	}
}
