<?php
/**
 * The file that defines the core plugin class
 *
 * @package    PRC_CHART_BUILDER
 */

namespace PRC\Platform\Chart_Builder;

use WP_Error;

/**
 * Loads the plugin's dependencies.
 *
 * @link       https://github.com/pewresearch/prc-religious-landscape-study
 * @since      3.0.0
 *
 * @package    PRC_CHART_BUILDER
 * @subpackage PRC_CHART_BUILDER/includes
 */

/**
 * The core plugin class, responsible for loading all dependencies, defining
 * the plugin version, and registering the hooks that define the plugin.
 *
 * This is used to define internationalization, admin-specific hooks, and
 * public-facing site hooks.
 *
 * Also maintains the unique identifier of this plugin as well as the current
 * version of the plugin.
 *
 * @since      3.0.0
 * @package    PRC_CHART_BUILDER
 * @subpackage PRC_CHART_BUILDER/includes
 * @author     Seth Rubenstein <srubenstein@pewresearch.org>
 */
class Plugin_Bootstrap {

	/**
	 * The loader that's responsible for maintaining and registering all hooks that power
	 * the plugin.
	 *
	 * @since    3.0.0
	 * @access   protected
	 * @var      Loader    $loader    Maintains and registers all hooks for the plugin.
	 */
	protected $loader;

	/**
	 * The unique identifier of this plugin.
	 *
	 * @since    3.0.0
	 * @access   protected
	 * @var      string    $plugin_name    The string used to uniquely identify this plugin.
	 */
	protected $plugin_name;

	/**
	 * The current version of the plugin.
	 *
	 * @since    3.0.0
	 * @access   protected
	 * @var      string    $version    The current version of the plugin.
	 */
	protected $version;

	/**
	 * Define the core functionality of chart-builder as initialized by hooks.
	 *
	 * @since    3.0.0
	 */
	public function __construct() {
		$this->version     = PRC_CHART_BUILDER_VERSION;
		$this->plugin_name = PRC_CHART_BUILDER_NAMESPACE;

		// Initialize the plugin and include the required modules dependencies.
		$this->load_dependencies();

		// Initialize and register the plugin modules and blocks.
		$this->register_modules();
		$this->register_blocks();
	}

	/**
	 * Include a file from the plugin's includes directory.
	 *
	 * @param mixed $file_path Relative file path within the includes directory.
	 * @return WP_Error|void
	 */
	public function include( $file_path ) {
		if ( file_exists( plugin_dir_path( __DIR__ ) . 'includes/' . $file_path ) ) {
			require_once plugin_dir_path( __DIR__ ) . 'includes/' . $file_path;
		} else {
			return new WP_Error( 'missing-dependency', __( 'Missing dependency.', 'prc-chart-builder' ) );
		}
	}

	/**
	 * Include all blocks.
	 */
	private function load_blocks() {
		$directory = 'local' === wp_get_environment_type() ? '/src' : '/build';
		if ( defined( 'WP_PLAYGROUND' ) && true === WP_PLAYGROUND ) {
			$directory = '/build';
		}
		$block_files = glob( PRC_CHART_BUILDER_DIR . $directory . '/*', GLOB_ONLYDIR );
		foreach ( $block_files as $block ) {
			$block      = basename( $block );
			$class_file = PRC_CHART_BUILDER_DIR . $directory . '/' . $block . '/class-' . $block . '.php';
			// Not every block directory ships a PHP class (e.g. editor-only
			// surfaces like `debug/`). Skip those rather than aborting the loop:
			// a single classless directory must not prevent sibling blocks that
			// sort after it alphabetically from registering.
			if ( ! file_exists( $class_file ) ) {
				continue;
			}
			require_once $class_file;
		}
	}

	/**
	 * Load the required dependencies for this plugin.
	 *
	 * Create an instance of the loader which will be used to register the hooks
	 * with WordPress.
	 *
	 * @since    3.0.0
	 * @access   private
	 */
	private function load_dependencies() {
		// Include plugin loading class.
		$this->include( 'class-loader.php' );
		$this->include( 'settings/class-theme-admin.php' );
		$this->include( 'settings/class-settings.php' );
		$this->include( 'settings/class-creation-ui-settings.php' );
		$this->include( 'settings/class-theme-font-tokens-migration.php' );
		$this->include( 'settings/class-theme-block-defaults.php' );
		$this->include( 'settings/class-theme-validator.php' );
		$this->include( 'settings/class-theme-cache-invalidator.php' );
		$this->include( 'settings/class-theme-seeder.php' );
		$this->include( 'settings/class-theme-seeder-cli.php' );
		$this->include( 'settings/class-theme-rest-controller.php' );
		$this->include( 'trait-chart-block-defaults.php' );
		$this->include( 'class-content-type.php' );
		$this->include( 'class-chart-template-post-type.php' );
		$this->include( 'class-synced-chart-auto-publish.php' );
		$this->include( 'class-block-utils.php' );
		$this->include( 'scroll-overflow.php' );
		$this->include( 'utils/class-table-export.php' );
		$this->include( 'class-canonical-parent.php' );
		$this->include( 'class-seo.php' );
		$this->include( 'class-block-migration.php' );
		$this->include( 'class-wp-cli-commands.php' );
		$this->include( 'class-distributor.php' );
		$this->include( 'class-content-for-agents-integration.php' );
		$this->include( 'class-email-newsletter-integration.php' );
		$this->include( 'class-attachments-report-integration.php' );
		$this->include( 'class-editor-plugin-exclusions.php' );
		$this->include( 'class-chart-static-images.php' );
		$this->include( 'class-charts-rest-field.php' );
		$this->include( 'class-apple-news-integration.php' );
		$this->include( 'class-json-ld.php' );
		$this->include( 'class-print-engine-integration.php' );
		$this->include( 'class-training.php' );
		$this->include( 'admin/class-admin.php' );
		$this->include( 'admin/class-chart-list.php' );
		$this->include( 'admin/class-chart-template-list.php' );
		$this->include( 'class-chart-templates-endpoint.php' );
		$this->include( 'class-chart-template-preview.php' );
		$this->include( 'class-chart-template-migrator.php' );
		if ( defined( 'WP_CLI' ) && WP_CLI ) {
			$this->include( 'cli/class-chart-templates-cli.php' );
		}
		$this->include( 'inspector-sidebar-panel/class-inspector-sidebar-panel.php' );
		$this->include( 'class-chart-export-endpoint.php' );
		$this->include( 'screenshot-providers/class-screenshot-capture-spec.php' );
		$this->include( 'screenshot-providers/interface-screenshot-provider.php' );
		$this->include( 'screenshot-providers/class-screenshotone-provider.php' );
		$this->include( 'screenshot-providers/class-cloudflare-provider.php' );
		$this->include( 'screenshot-providers/class-firebase-provider.php' );
		$this->include( 'screenshot-providers/class-endpoint-provider.php' );
		$this->include( 'screenshot-providers/class-screenshot-provider-registry.php' );
		if ( file_exists( plugin_dir_path( __DIR__ ) . 'includes/class-screenshot-service.php' ) ) {
			$this->include( 'class-screenshot-service.php' );
		}
		$this->include( 'settings/class-screenshot-settings.php' );
		if ( file_exists( plugin_dir_path( __DIR__ ) . 'includes/class-png-export.php' ) ) {
			$this->include( 'class-png-export.php' );
		}

		$this->load_blocks();

		// Initialize the loader.
		$this->loader = new Loader();
		$this->loader->add_action( 'init', $this, 'register_default_templates' );
	}

	/**
	 * Register the various modules that make the RLS plugin and overall system work.
	 *
	 * @since   3.0.0
	 * @access private
	 * @throws \Error When screenshot bootstrap fails for a reason other than a missing ScreenshotOne SDK class.
	 */
	private function register_modules() {
		new Settings( $this->get_loader() );
		new Theme_REST_Controller( $this->get_loader() );
		new Creation_UI_Settings( $this->get_loader() );
		new Screenshot_Settings( $this->get_loader() );
		new Theme_Admin( $this->get_loader() );
		new Content_Type( $this->get_loader() );
		new Chart_Template_Post_Type( $this->get_loader() );
		new Charts_Rest_Field( $this->get_loader() );
		new Synced_Chart_Auto_Publish( $this->get_loader() );
		new SEO( $this->get_loader() );
		new Block_Migration( $this->get_loader() );
		new Distributor( $this->get_loader() );
		new Content_For_Agents_Integration( $this->get_loader() );
		new Email_Newsletter_Integration( $this->get_loader() );
		new Attachments_Report_Integration();
		new Editor_Plugin_Exclusions();
		new Apple_News_Integration( $this->get_loader() );
		new JSON_LD( $this->get_loader() );
		new Print_Engine_Integration( $this->get_loader() );
		new Training( $this->get_loader() );
		new Admin( $this->get_loader() );
		new Chart_List( $this->get_loader() );
		new Chart_Template_List( $this->get_loader() );
		new Chart_Templates_Endpoint( $this->get_loader() );
		new Chart_Template_Preview( $this->get_loader() );
		new Inspector_Sidebar_Panel( $this->get_loader() );
		new Chart_Export_Endpoint( $this->get_loader() );
		if ( class_exists( __NAMESPACE__ . '\Screenshot_Service' ) && class_exists( __NAMESPACE__ . '\PNG_Export' ) ) {
			try {
				$screenshot_service = new Screenshot_Service();
				new PNG_Export( $this->get_loader(), $screenshot_service );
			} catch ( \Error $e ) {
				// Production 1.13.7 still constructs ScreenshotOne\Sdk\Client
				// during Screenshot_Service::__construct(). A missing class
				// must not fatal WordPress (seen on /wp-admin/upgrade.php/).
				if ( false === strpos( $e->getMessage(), 'ScreenshotOne\\Sdk\\Client' ) ) {
					throw $e;
				}
				// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- optional screenshot capture must not take down the request.
				error_log( '[PRC Chart Builder] Screenshot service skipped: ' . $e->getMessage() );
			}
		}

		// After WP AI plugins_loaded bootstrap (priority 10); Abstract_Feature is not autoloadable before that.
		add_action( 'plugins_loaded', array( $this, 'register_wp_ai_features' ), 11 );
	}

	/**
	 * Load Chart AI classes and register the feature with the WP AI plugin.
	 *
	 * Chart generation calls Anthropic or OpenRouter. It does not call the
	 * Google Generative Language API, so this method does not filter
	 * http_request_args.
	 *
	 * @return void
	 */
	public function register_wp_ai_features() {
		if ( ! class_exists( '\WordPress\AI\Abstracts\Abstract_Feature' ) ) {
			return;
		}

		$this->include( 'ai-experiment/class-chart-ai-ability.php' );
		$this->include( 'ai-experiment/class-chart-ai-experiment.php' );

		if ( ! class_exists( '\PRC\Platform\Chart_Builder\Chart_AI_Experiment' ) ) {
			return;
		}

		add_action(
			'wpai_register_features',
			static function ( $registry ) {
				$registry->register_feature( new Chart_AI_Experiment() );
			}
		);
	}

	/**
	 * Register the various blocks that make the RLS plugin and overall system work.
	 *
	 * @since   3.0.0
	 * @access private
	 */
	private function register_blocks() {
		\wp_register_block_metadata_collection(
			PRC_CHART_BUILDER_DIR . '/build',
			PRC_CHART_BUILDER_DIR . '/build/blocks-manifest.php'
		);
		if ( ! defined( 'WP_PLAYGROUND' ) || true !== WP_PLAYGROUND ) {
			if ( class_exists( __NAMESPACE__ . '\Synced_Chart' ) ) {
				new Synced_Chart( $this->get_loader() );
			}
		}
		new Controller( $this->get_loader() );
		new Chart( $this->get_loader() );
		new Chart_Usage_Links( $this->get_loader() );
		new Chart_Index( $this->get_loader() );
	}

	/**
	 * Register the default block templates for the RLS plugin.
	 */
	public function register_default_templates() {
		/**
		 * Get the content of a template file.
		 *
		 * @param string $template The template file name.
		 * @return string The content of the template file.
		 */
		function get_template_content( $template ) {
			ob_start();
			include PRC_CHART_BUILDER_DIR . "/templates/{$template}";
			return ob_get_clean();
		}

		if ( defined( 'WP_PLAYGROUND' ) && true === WP_PLAYGROUND ) {
			\register_block_template(
				'prc-chart-builder//single-chart-playground',
				array(
					'title'       => __( 'Single Chart Playground', 'prc-chart-builder' ),
					'description' => __( 'Displays a single chart.', 'prc-chart-builder' ),
					'content'     => get_template_content( 'single-chart-playground.php' ),
				)
			);
		} else {
			\register_block_template(
				'prc-chart-builder//single-chart',
				array(
					'title'       => __( 'Single Chart', 'prc-chart-builder' ),
					'description' => __( 'Displays a single chart.', 'prc-chart-builder' ),
					'content'     => get_template_content( 'single-chart.php' ),
				)
			);
		}
	}

	/**
	 * Run the loader to execute all of the hooks with WordPress.
	 *
	 * @since    3.0.0
	 */
	public function run() {
		$this->loader->run();
	}

	/**
	 * The name of the plugin used to uniquely identify it within the context of
	 * WordPress and to define internationalization functionality.
	 *
	 * @since     1.0.0
	 * @return    string    The name of the plugin.
	 */
	public function get_plugin_name() {
		return $this->plugin_name;
	}

	/**
	 * The reference to the class that orchestrates the hooks with the plugin.
	 *
	 * @since     1.0.0
	 * @return    PRC_CHART_BUILDER_Loader    Orchestrates the hooks of the plugin.
	 */
	public function get_loader() {
		return $this->loader;
	}

	/**
	 * Retrieve the version number of the plugin.
	 *
	 * @since     1.0.0
	 * @return    string    The version number of the plugin.
	 */
	public function get_version() {
		return $this->version;
	}
}
