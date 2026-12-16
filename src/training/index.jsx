/**
 * Chart Builder training: the "Build your first chart" module and the data
 * table help tip. PHP registers the module with prc-wp-admin-training
 * (`includes/class-training.php`), which gives this script its session in a
 * training sandbox.
 */

/**
 * External Dependencies
 */
import { TrainingTour, mountHelpTips, mountTraining } from '@prc/training';

/**
 * Internal Dependencies
 */
import { STEPS, helpTips } from './steps';

const MODULE_ID = 'chart-builder-basics';

// The wizard keeps Back and Continue in the bottom corners, so the paused pill
// goes between them.
mountTraining(
	MODULE_ID,
	<TrainingTour
		moduleId={MODULE_ID}
		steps={STEPS}
		pillPlacement="bottom-center"
	/>
);
mountHelpTips(helpTips(window.prcChartBuilderTraining?.media));
