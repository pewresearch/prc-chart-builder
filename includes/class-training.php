<?php
/**
 * Chart Builder training module and the script for its steps and the data table help tip.
 *
 * @package PRC\Platform\Chart_Builder
 */

declare( strict_types=1 );

namespace PRC\Platform\Chart_Builder;

use PRC\Primitives\Training\Media;
use PRC\Primitives\Training\Screen;
use PRC\Primitives\Training\Session;

/**
 * Soft-depends on prc-wp-admin-training through its register action. The steps
 * and the help tip are in `src/training/`, on the `@prc/training` package.
 */
class Training {
	use Chart_Block_Defaults;

	public const MODULE_ID     = 'chart-builder-basics';
	public const SCRIPT_HANDLE = 'prc-chart-builder-training';
	public const JS_GLOBAL     = 'prcChartBuilderTraining';

	/**
	 * Constructor.
	 *
	 * @param Loader $loader Loader.
	 */
	public function __construct( Loader $loader ) {
		$loader->add_action( 'prc_wp_admin_training_register_modules', $this, 'register_module' );
		$loader->add_action( 'admin_enqueue_scripts', $this, 'register_script' );
	}

	/**
	 * Register the Chart Builder training module.
	 *
	 * @hook prc_wp_admin_training_register_modules
	 *
	 * @param object $registry Training module registry.
	 */
	public function register_module( $registry ): void {
		if ( ! is_object( $registry ) || ! method_exists( $registry, 'register' ) ) {
			return;
		}

		$registry->register( $this->module_config() );
	}

	/**
	 * Training module definition.
	 *
	 * @return array<string, mixed>
	 */
	public function module_config(): array {
		return array(
			'id'         => self::MODULE_ID,
			'title'      => __( 'Build your first chart', 'prc-chart-builder' ),
			'version'    => 1,
			'capability' => 'edit_posts',
			'screens'    => array( self::editor_screen() ),
			'script'     => self::SCRIPT_HANDLE,
			'builder'    => Content_Type::$post_type,
			'gated'      => true,
			'sandbox'    => array(
				'post_type' => Content_Type::$post_type,
				'template'  => $this->sandbox_content(),
			),
			'requires'   => array(),
			'order'      => 10,
		);
	}

	/**
	 * The chart editor, as a training screen.
	 *
	 * @return array{kind: string, postType: string}
	 */
	public static function editor_screen(): array {
		return array(
			'kind'     => 'postTypeEditor',
			'postType' => Content_Type::$post_type,
		);
	}

	/**
	 * Register the training script. In the chart editor, load it for the data table help tip.
	 *
	 * In a training sandbox, prc-wp-admin-training loads the same script and
	 * gives it the module session.
	 *
	 * @hook admin_enqueue_scripts
	 */
	public function register_script(): void {
		$asset_file = PRC_CHART_BUILDER_DIR . '/build/training/index.asset.php';
		if ( ! file_exists( $asset_file ) ) {
			return;
		}

		$asset = include $asset_file;
		wp_register_script(
			self::SCRIPT_HANDLE,
			plugins_url( 'build/training/index.js', PRC_CHART_BUILDER_DIR . '/prc-chart-builder.php' ),
			(array) ( $asset['dependencies'] ?? array() ),
			(string) ( $asset['version'] ?? PRC_CHART_BUILDER_VERSION ),
			true
		);
		wp_set_script_translations( self::SCRIPT_HANDLE, 'prc-chart-builder' );

		if ( ! class_exists( Screen::class ) || ! Screen::matches( self::editor_screen(), Screen::current() ) || ! current_user_can( 'edit_posts' ) ) {
			return;
		}

		wp_add_inline_script(
			self::SCRIPT_HANDLE,
			sprintf(
				'window.%s = %s;',
				self::JS_GLOBAL,
				(string) wp_json_encode( array( 'media' => (object) Media::resolve_map( self::help_tip_media() ) ) )
			),
			'before'
		);
		wp_enqueue_script( self::SCRIPT_HANDLE );
		wp_enqueue_style( Session::SCRIPT_HANDLE );
	}

	/**
	 * Media for the help tips, keyed by the name the script uses. The values are
	 * attachment slugs on the primary site.
	 *
	 * @return array<string, array<string, string>>
	 */
	public static function help_tip_media(): array {
		return array(
			'dataTable' => array(
				'poster' => 'chart-builder-data-table-poster',
				'video'  => 'chart-builder-data-table-video',
				'alt'    => __( 'Pasting spreadsheet values into the chart data table', 'prc-chart-builder' ),
			),
		);
	}

	/**
	 * Block markup for the sandbox: a horizontal bar chart with practice data.
	 *
	 * The table block saves static HTML, so the sandbox uses markup, not a block template array.
	 */
	public function sandbox_content(): string {
		$rows   = array(
			__( 'Fall', 'prc-chart-builder' )   => 35,
			__( 'Summer', 'prc-chart-builder' ) => 28,
			__( 'Spring', 'prc-chart-builder' ) => 22,
			__( 'Winter', 'prc-chart-builder' ) => 15,
		);
		$column = __( 'Favorite season', 'prc-chart-builder' );
		$value  = __( 'Percent', 'prc-chart-builder' );

		$body       = '';
		$chart_data = array();
		foreach ( $rows as $label => $number ) {
			$body        .= '<tr><td data-prc-v-col="0">' . esc_html( $label ) . '</td><td data-prc-v-col="1">' . (int) $number . '</td></tr>';
			$chart_data[] = array(
				'x'    => $label,
				$value => (string) $number,
			);
		}

		$table = serialize_block(
			array(
				'blockName'    => 'prc-block/table',
				'attrs'        => array(
					'isScrollOnPc'     => true,
					'isScrollOnMobile' => true,
					'sticky'           => 'first-column',
					'fontFamily'       => 'sans-serif',
					'fontSize'         => 'small',
					'className'        => 'chart-builder-data-table',
				),
				'innerBlocks'  => array(),
				'innerHTML'    => '',
				'innerContent' => array(
					'<figure class="wp-block-prc-block-table is-scroll-on-pc is-scroll-on-mobile chart-builder-data-table has-sans-serif-font-family has-small-font-size"><table class="has-fixed-layout is-sticky-first-column"><colgroup><col/><col/></colgroup><thead><tr><th>' . esc_html( $column ) . '</th><th>' . esc_html( $value ) . '</th></tr></thead><tbody>' . $body . '</tbody></table></figure>',
				),
			)
		);

		$chart = serialize_block(
			array(
				'blockName'    => 'prc-chart-builder/chart',
				'attrs'        => $this->deep_merge(
					$this->deep_merge( $this->get_chart_block_defaults(), $this->get_variation_template_defaults( 'bar' ) ),
					array(
						'_version' => 'v2',
						'metadata' => array(
							'title'    => __( 'Practice chart: Fall is the most popular season', 'prc-chart-builder' ),
							'subtitle' => __( '% of people in this practice data who name each season as their favorite', 'prc-chart-builder' ),
							'note'     => '',
							'source'   => __( 'Source: Practice data for Chart Builder training. Not survey results.', 'prc-chart-builder' ),
						),
						'io'       => array(
							'chartData'           => $chart_data,
							'availableCategories' => array( $value ),
							'independentVariable' => $column,
							'defaultShouldRender' => true,
						),
						'lock'     => array(
							'move'   => true,
							'remove' => true,
						),
					)
				),
				'innerBlocks'  => array(),
				'innerHTML'    => '',
				'innerContent' => array(),
			)
		);

		return serialize_block(
			array(
				'blockName'    => 'prc-chart-builder/controller',
				'attrs'        => array(
					'chartType' => 'bar',
					'lock'      => array(
						'move'   => true,
						'remove' => true,
					),
				),
				'innerBlocks'  => array(),
				'innerHTML'    => '',
				'innerContent' => array( "\n" . $table . "\n\n" . $chart . "\n" ),
			)
		);
	}
}
