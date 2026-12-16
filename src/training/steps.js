/**
 * WordPress Dependencies
 */
import { __ } from '@wordpress/i18n';

const WIZARD = '.prc-chart-cpt-wizard';

/**
 * Selector for a step button in the chart wizard progress bar.
 *
 * A step button only renders for a step the user can move to, so clicking
 * the step the wizard is already on finds nothing and does nothing.
 *
 * @param {number} step 1-based wizard step.
 * @return {string} Selector.
 */
function wizardStepButton(step) {
	return `${WIZARD} .prc-chart-wizard__steps > li:nth-child(${step}) .prc-chart-wizard__step-button`;
}

/**
 * Selector for an element on one wizard step.
 *
 * @param {string} step     `data-wizard-step` value.
 * @param {string} selector Selector inside that step.
 * @return {string} Selector.
 */
function onWizardStep(step, selector) {
	return `${WIZARD}[data-wizard-step="${step}"] ${selector}`;
}

export const DATA_TABLE = onWizardStep('data', '.chart-builder-data-table');

/**
 * Steps of the "Build your first chart" module, over the sandbox chart.
 */
export const STEPS = [
	{
		id: 'chart-training-intro',
		title: __('Practice on your own chart', 'prc-chart-builder'),
		description: __(
			'This draft is yours to practice on. Only you can see it, and it is deleted after three days. Use Next and Back to move through the tour.',
			'prc-chart-builder'
		),
		selector: null,
	},
	{
		id: 'chart-training-steps',
		title: __('Four steps build a chart', 'prc-chart-builder'),
		description: __(
			'Select Template, Add Data, Style Chart, and Preview Chart. Click a step to go to it. Next opens Add Data.',
			'prc-chart-builder'
		),
		selector: `${WIZARD} .prc-chart-wizard__steps`,
		clickOnNext: wizardStepButton(2),
		side: 'bottom',
	},
	{
		id: 'chart-training-data',
		title: __('Add your data', 'prc-chart-builder'),
		description: __(
			'Type in the table, paste values from a spreadsheet, or upload a CSV file. The first column labels the bars. The preview changes as you type.',
			'prc-chart-builder'
		),
		selector: DATA_TABLE,
		clickOnNext: wizardStepButton(3),
		side: 'right',
	},
	{
		id: 'chart-training-style',
		title: __('Style the chart', 'prc-chart-builder'),
		description: __(
			'Use the Appearance, Data, Text, and chart type tabs to set colors, labels, and sizes. You can also drag labels on the live preview.',
			'prc-chart-builder'
		),
		selector: onWizardStep(
			'configure',
			'.prc-chart-modal__configure-controls'
		),
		clickOnBack: wizardStepButton(2),
		side: 'right',
	},
	{
		id: 'chart-training-advanced',
		title: __('Advanced Settings', 'prc-chart-builder'),
		description: __(
			'Advanced Settings opens every chart control in the block sidebar, such as axes, legend, tooltips, and annotations.',
			'prc-chart-builder'
		),
		selector: onWizardStep(
			'configure',
			'.prc-chart-wizard__design-mode-entry'
		),
		clickOnNext: wizardStepButton(4),
		side: 'top',
	},
	{
		id: 'chart-training-preview',
		title: __('Preview the chart', 'prc-chart-builder'),
		description: __(
			'Check the chart at desktop, tablet, and mobile widths, in light and dark mode, and with color vision filters. These settings change only the preview.',
			'prc-chart-builder'
		),
		selector: onWizardStep(
			'preview',
			'.prc-chart-modal__configure-controls'
		),
		clickOnBack: wizardStepButton(3),
		side: 'right',
	},
	{
		id: 'chart-training-save',
		title: __('Save your chart', 'prc-chart-builder'),
		description: __(
			'Save draft keeps your work. This practice chart stays a private draft. Click Done to finish your training.',
			'prc-chart-builder'
		),
		selector: '.editor-post-save-draft, .editor-post-saved-state',
		side: 'bottom',
	},
];

/**
 * Help tips in the chart editor. They show with or without a training session.
 *
 * @param {Object} media Resolved media keyed by name, from PHP.
 * @return {Object[]} Tips for `mountHelpTips()`.
 */
export function helpTips(media = {}) {
	return [
		{
			id: 'prc-chart-builder/data-table-help',
			selector: DATA_TABLE,
			title: __('Chart data', 'prc-chart-builder'),
			description: __(
				'This table is the chart data. Type, paste from a spreadsheet, or upload a CSV file. The first column labels the chart.',
				'prc-chart-builder'
			),
			side: 'bottom',
			media: media.dataTable ?? null,
		},
	];
}
