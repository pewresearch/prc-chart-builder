/**
 * Training anchor ids in the chart wizard. The wizard renders them with
 * `TrainingAnchor`; the training steps and help tips point at them.
 */
export const ANCHORS = {
	wizardSteps: 'prc-chart-builder/wizard-steps',
	dataTable: 'prc-chart-builder/data-table',
	styleControls: 'prc-chart-builder/style-controls',
	advancedSettings: 'prc-chart-builder/advanced-settings',
	previewControls: 'prc-chart-builder/preview-controls',
};

/**
 * Anchor id of a step button in the wizard progress bar.
 *
 * @param {number} step 1-based wizard step.
 * @return {string} Anchor id.
 */
export function wizardStepAnchor(step) {
	return `prc-chart-builder/wizard-step-${step}`;
}
