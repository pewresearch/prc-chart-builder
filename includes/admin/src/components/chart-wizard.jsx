/* eslint-disable max-lines-per-function */
/* eslint-disable max-lines */
/* eslint-disable import/no-extraneous-dependencies */
/**
 * ChartWizard — the container-agnostic Add-New-Chart flow (PRC-527).
 *
 * Holds all wizard state + step routing. Full flow: Type → Template → Data →
 * Configure → Create. Inline mode (classic controller placeholder) stops after
 * template selection and inserts the template content immediately.
 * It renders no shell of its own — CreateNewChartModal hosts it at
 * `layout="compact"` for synced-chart insert and the classic controller
 * placeholder. Chart CPT creation uses ChartCptWizardShell instead.
 *
 * WordPress Dependencies
 */
import apiFetch from '@wordpress/api-fetch';
import { parse, serialize } from '@wordpress/blocks';
import { Notice, Flex, Spinner } from '@wordpress/components';
import { useCallback, useEffect, useMemo, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
/**
 * Internal Dependencies
 */
import SelectChartStep from '../../../../src/shared/select-chart-step/select-chart-step';
import useChartTemplates from '../../../../src/shared/select-chart-step/use-chart-templates';
import {
	buildChartEditUrl,
	CHART_FLOW_CREATE,
} from '../../../../src/shared/chart-flow-handoff';
import { getWizardScreens } from '../../../../src/shared/wizard-screens';
import AICreateStep from './ai-create-step';
import ConfigurePreviewStep from './configure-preview-step';
import DataStep from './data-step';
import {
	WizardActionBar,
	TemplateResetWarning,
	WizardStepProgress,
	WizardStepExplainer,
	CREATE_WIZARD_STEPS,
	canReachCreateWizardStep,
	getActiveWizardStep,
	getContinueToNextStepLabel,
} from './wizard-chrome';
import {
	deriveChartAttributesOnNext,
	getChartPostTitle,
} from '../utils/configure-preview/chart-attributes';
import {
	assembleChartBlocks,
	extractChartAttributes,
	extractTableBlock,
} from '../utils/configure-preview/chart-blocks';

// ── Helpers ───────────────────────────────────────────────────────────────────

function getEditUrl(postId) {
	return buildChartEditUrl(postId, { chartFlow: CHART_FLOW_CREATE });
}

function openCreatedChart(postId) {
	window.location.href = getEditUrl(postId);
}

async function createChartPost(title, content) {
	return apiFetch({
		path: '/wp/v2/chart',
		method: 'POST',
		data: {
			title: title || __('Untitled Chart', 'prc-chart-builder'),
			content,
			status: 'draft',
		},
	});
}

// ── Wizard ─────────────────────────────────────────────────────────────────────

/**
 * @param {Object}   props
 * @param {string}   [props.mode]          'create-post' (admin) or 'inline' (block editor).
 * @param {string}   [props.layout]        'full' or 'compact' spatial treatment.
 * @param {Function} [props.afterCreate]   `(postId, chart) => Promise<void>` for inline insert.
 * @param {Function} [props.onExit]        Called after an inline create to dismiss the host.
 * @param {Function} [props.onTitleChange] Receives the contextual step title (for the modal header).
 */
export default function ChartWizard({
	mode = 'create-post',
	layout: wizardLayout = mode === 'inline' ? 'compact' : 'full',
	afterCreate,
	onExit,
	onTitleChange,
}) {
	const [selectedType, setSelectedType] = useState(null);
	const [selectedTemplate, setSelectedTemplate] = useState(null);
	const wizardScreens = useMemo(() => getWizardScreens(), []);
	const [activeScreenSlug, setActiveScreenSlug] = useState(null);
	const [wizardStep, setWizardStep] = useState('select');
	const [tableBlocks, setTableBlocks] = useState([]);
	const [chartAttributes, setChartAttributes] = useState(null);
	const [previewKey, setPreviewKey] = useState(0);
	const [isCreating, setIsCreating] = useState(false);
	const [createError, setCreateError] = useState(null);
	const [showTemplateResetWarning, setShowTemplateResetWarning] =
		useState(false);

	// Tab state for Step 2 — 'template' or 'ai'. Only shown when aiEnabled.
	const aiEnabled = !!window?.prcChartBuilderLibrary?.aiEnabled;
	const [activeTab, setActiveTab] = useState('template');
	const isInlineMode = mode === 'inline';

	const {
		templates,
		templatesLoading,
		templatesError,
		researchAreas,
		researchArea,
		setResearchArea,
		typeTotal,
	} = useChartTemplates(selectedType);

	const commitSelectedTemplate = useCallback((template) => {
		if (!template) {
			return;
		}
		const templateBlocks = parse(template.content, {
			__unstableSkipMigrationLogs: true,
		});
		const tableBlock = extractTableBlock(templateBlocks);
		const baseAttributes = extractChartAttributes(templateBlocks);
		setTableBlocks(tableBlock ? [tableBlock] : []);
		// Seed the live preview immediately on entering the Data step (rather
		// than deferring to "Next") so the chart shows alongside the table.
		setChartAttributes(
			deriveChartAttributesOnNext({
				tableAttributes: tableBlock?.attributes ?? {},
				currentChartAttributes: null,
				baseAttributes,
			})
		);
		setCreateError(null);
		setIsCreating(false);
		setWizardStep('data');
	}, []);

	// Keep the Data-step preview in sync with table edits: debounce-refresh the
	// chart attributes from the current table (preserving any curated edits).
	useEffect(() => {
		if (wizardStep !== 'data') {
			return undefined;
		}
		const tableAttributes = tableBlocks[0]?.attributes ?? {};
		const handle = setTimeout(() => {
			setChartAttributes((prev) =>
				prev
					? deriveChartAttributesOnNext({
							tableAttributes,
							currentChartAttributes: prev,
							baseAttributes: prev,
						})
					: prev
			);
		}, 250);
		return () => clearTimeout(handle);
	}, [tableBlocks, wizardStep]);

	const handleChartCreated = useCallback(
		async (postId, chart) => {
			if (afterCreate) {
				await afterCreate(postId, chart);
				onExit?.();
			} else {
				window.location.href = getEditUrl(postId);
			}
		},
		[afterCreate, onExit]
	);

	const handleSelectType = useCallback((term) => {
		setSelectedType(term);
		setSelectedTemplate(null);
		setActiveTab('template');
	}, []);

	const handleSelectTemplate = useCallback(
		async (template) => {
			if (!isInlineMode) {
				setSelectedTemplate(template);
				return;
			}

			setIsCreating(true);
			setCreateError(null);

			try {
				const templateBlocks = parse(template.content, {
					__unstableSkipMigrationLogs: true,
				});
				const baseAttributes = extractChartAttributes(templateBlocks);
				const postTitle = getChartPostTitle(baseAttributes);

				await handleChartCreated(null, {
					content: template.content,
					title: postTitle,
				});
			} catch (err) {
				setCreateError(
					err?.message ||
						__('Failed to insert chart.', 'prc-chart-builder')
				);
				setIsCreating(false);
			}
		},
		[isInlineMode, handleChartCreated]
	);

	const handleBackToTypes = useCallback(() => {
		setSelectedType(null);
		setSelectedTemplate(null);
		setActiveTab('template');
		setActiveScreenSlug(null);
	}, []);

	const resetToTemplates = useCallback(() => {
		setSelectedTemplate(null);
		setWizardStep('select');
		setChartAttributes(null);
		setCreateError(null);
	}, []);

	const handleBackToTemplates = useCallback(() => {
		setShowTemplateResetWarning(true);
	}, []);

	const confirmTemplateReset = useCallback(() => {
		setShowTemplateResetWarning(false);
		resetToTemplates();
	}, [resetToTemplates]);

	const handleDataNext = useCallback(() => {
		// Flush the latest table edits into the preview attributes in case a
		// debounced refresh is still pending, then advance.
		const tableAttributes = tableBlocks[0]?.attributes ?? {};
		setChartAttributes((previous) =>
			previous
				? deriveChartAttributesOnNext({
						tableAttributes,
						currentChartAttributes: previous,
						baseAttributes: previous,
					})
				: previous
		);
		setPreviewKey(Date.now());
		setWizardStep('configure');
	}, [tableBlocks]);

	const handleConfigureBack = useCallback(() => {
		setWizardStep('data');
		setCreateError(null);
	}, []);

	const handleConfigureCreate = useCallback(async () => {
		if (!selectedTemplate || !chartAttributes) {
			return;
		}

		setIsCreating(true);
		setCreateError(null);

		try {
			const templateBlocks = parse(selectedTemplate.content, {
				__unstableSkipMigrationLogs: true,
			});
			const assembled = assembleChartBlocks(templateBlocks, {
				tableBlock: tableBlocks[0],
				chartAttributes,
			});
			const content = serialize(assembled);
			// The post title is drawn from the chart's own metadata title —
			// there is no separate title field.
			const postTitle = getChartPostTitle(chartAttributes);

			if (mode === 'inline') {
				await handleChartCreated(null, {
					content,
					title: postTitle,
				});
			} else {
				const chart = await createChartPost(postTitle, content);
				await handleChartCreated(chart.id, chart);
			}
		} catch (err) {
			setCreateError(
				err?.message ||
					(mode === 'inline'
						? __('Failed to insert chart.', 'prc-chart-builder')
						: __('Failed to create chart.', 'prc-chart-builder'))
			);
			setIsCreating(false);
		}
	}, [
		selectedTemplate,
		chartAttributes,
		tableBlocks,
		mode,
		handleChartCreated,
	]);

	/**
	 * Called by AICreateStep when the user accepts the generated content.
	 * Synthesize a template-like object and advance to the Data step.
	 */
	const handleAIAccept = useCallback(
		({ content, csvText }) => {
			const template = {
				name: '__ai_generated__',
				title: __('AI Generated', 'prc-chart-builder'),
				content,
				csvText: csvText || '',
			};
			setSelectedTemplate(template);
			commitSelectedTemplate(template);
		},
		[commitSelectedTemplate]
	);

	const renderAI = useCallback(
		({ chartType, onBack, onAccept }) => (
			<AICreateStep
				chartType={chartType}
				onBack={onBack}
				onAccept={onAccept}
			/>
		),
		[]
	);

	const activeScreen =
		wizardScreens.find((screen) => screen.slug === activeScreenSlug) ??
		null;
	const ActiveScreen = activeScreen?.component;

	// Classic controller inline flow: type + template only (no data/configure).
	const showTemplateOnlyPicker = isInlineMode && !activeScreen;

	// Full-layout chrome: top step progress + bottom action bar own navigation
	// (steps suppress their inline buttons at `full`).
	const isFull = wizardLayout === 'full';
	const activeStep = getActiveWizardStep({ selectedTemplate, wizardStep });

	// Contextual title for the host header (e.g. the Modal title bar).
	const wizardTitle = useMemo(() => {
		if (activeScreen) {
			return activeScreen.title;
		}
		if (activeStep === 1 && selectedType) {
			return activeTab === 'ai'
				? `${selectedType.label} — ${__('Chart Wizard (Experimental)', 'prc-chart-builder')}`
				: `${selectedType.label} — ${__('Choose a Template', 'prc-chart-builder')}`;
		}
		if (selectedTemplate && wizardStep === 'configure') {
			return __('Configure & Preview', 'prc-chart-builder');
		}
		if (selectedTemplate && wizardStep === 'data') {
			return __('Add Chart Data', 'prc-chart-builder');
		}
		return isInlineMode
			? __('Add Chart', 'prc-chart-builder')
			: __('Add New Chart', 'prc-chart-builder');
	}, [
		activeScreen,
		selectedType,
		selectedTemplate,
		activeTab,
		wizardStep,
		isInlineMode,
		activeStep,
	]);

	useEffect(() => {
		onTitleChange?.(wizardTitle);
	}, [wizardTitle, onTitleChange]);

	let actionBack = null;
	let actionBackLabel;
	let actionPrimary = null;
	if (activeStep === 1) {
		if (selectedType || activeScreen) {
			actionBack = handleBackToTypes;
			actionBackLabel = __('Chart types', 'prc-chart-builder');
		}
		if (selectedTemplate && !isInlineMode) {
			actionPrimary = {
				label: getContinueToNextStepLabel(
					activeStep,
					CREATE_WIZARD_STEPS
				),
				onClick: () => commitSelectedTemplate(selectedTemplate),
			};
		}
		// On the type grid the host header provides the "Back to Library" exit.
	} else if (activeStep === 2) {
		actionBack = handleBackToTemplates;
		actionPrimary = {
			label: getContinueToNextStepLabel(activeStep, CREATE_WIZARD_STEPS),
			onClick: handleDataNext,
			disabled: !canReachCreateWizardStep(2, selectedTemplate),
		};
	} else if (activeStep === 3) {
		actionBack = handleConfigureBack;
		actionPrimary = {
			label: isInlineMode
				? __('Insert Chart', 'prc-chart-builder')
				: __('Create Chart', 'prc-chart-builder'),
			onClick: handleConfigureCreate,
			busy: isCreating,
			busyLabel: isInlineMode
				? __('Inserting…', 'prc-chart-builder')
				: __('Creating…', 'prc-chart-builder'),
			disabled: !chartAttributes,
		};
	}

	return (
		<div className="prc-chart-wizard" data-layout={wizardLayout}>
			{showTemplateResetWarning && (
				<TemplateResetWarning
					onCancel={() => setShowTemplateResetWarning(false)}
					onConfirm={confirmTemplateReset}
				/>
			)}
			{isFull && (
				<>
					<WizardStepProgress
						activeStep={activeStep}
						steps={CREATE_WIZARD_STEPS}
					/>
					<WizardStepExplainer
						activeStep={activeStep}
						steps={CREATE_WIZARD_STEPS}
					/>
				</>
			)}

			{templatesError && showTemplateOnlyPicker && !selectedTemplate && (
				<Notice
					status="error"
					isDismissible={false}
					className="prc-chart-modal__pattern-error"
				>
					{__(
						"Couldn't load the template library. Saved templates won't appear until this is resolved — see the browser console for the underlying error.",
						'prc-chart-builder'
					)}
				</Notice>
			)}

			{createError && showTemplateOnlyPicker && (
				<Notice status="error" isDismissible={false}>
					{createError}
				</Notice>
			)}

			{ActiveScreen && (
				<ActiveScreen
					onBack={handleBackToTypes}
					postId={null}
					onChartCreated={openCreatedChart}
				/>
			)}

			{showTemplateOnlyPicker && isCreating && (
				<Flex justify="center" style={{ padding: '32px' }}>
					<Spinner />
				</Flex>
			)}

			{showTemplateOnlyPicker && !isCreating && !selectedTemplate && (
				<SelectChartStep
					layout={wizardLayout}
					selectedType={selectedType}
					onSelectType={handleSelectType}
					templates={templates}
					templatesLoading={templatesLoading}
					researchAreas={researchAreas}
					researchArea={researchArea}
					onChangeResearchArea={setResearchArea}
					typeTotal={typeTotal}
					onSelectTemplate={handleSelectTemplate}
					selectedTemplate={selectedTemplate}
					onBackToTypes={handleBackToTypes}
				/>
			)}

			{!isInlineMode && activeStep === 1 && !activeScreen && (
				<SelectChartStep
					layout={wizardLayout}
					selectedType={selectedType}
					onSelectType={handleSelectType}
					screens={wizardScreens}
					onOpenScreen={setActiveScreenSlug}
					templates={templates}
					templatesLoading={templatesLoading}
					researchAreas={researchAreas}
					researchArea={researchArea}
					onChangeResearchArea={setResearchArea}
					typeTotal={typeTotal}
					onSelectTemplate={handleSelectTemplate}
					selectedTemplate={selectedTemplate}
					onBackToTypes={handleBackToTypes}
					aiEnabled={aiEnabled}
					activeTab={activeTab}
					onChangeTab={setActiveTab}
					onAIAccept={handleAIAccept}
					renderAI={renderAI}
					primaryAction={actionPrimary}
				/>
			)}

			{selectedType && selectedTemplate && wizardStep === 'data' && (
				<DataStep
					tableBlocks={tableBlocks}
					onTableChange={setTableBlocks}
					onBack={handleBackToTemplates}
					onNext={handleDataNext}
					layout={wizardLayout}
					chartAttributes={chartAttributes}
					onChartAttributesChange={setChartAttributes}
					previewKey={previewKey}
				/>
			)}

			{selectedType &&
				selectedTemplate &&
				wizardStep === 'configure' &&
				chartAttributes && (
					<ConfigurePreviewStep
						chartAttributes={chartAttributes}
						onChartAttributesChange={setChartAttributes}
						previewKey={previewKey}
						onBack={handleConfigureBack}
						onCreate={handleConfigureCreate}
						isCreating={isCreating}
						createError={createError}
						mode={mode}
						layout={wizardLayout}
					/>
				)}

			{isFull && (
				<>
					{createError && activeStep === 3 && (
						<Notice status="error" isDismissible={false}>
							{createError}
						</Notice>
					)}
					<WizardActionBar
						activeStep={activeStep}
						steps={CREATE_WIZARD_STEPS}
						onBack={actionBack}
						backLabel={actionBackLabel}
						primary={actionPrimary}
					/>
				</>
			)}
		</div>
	);
}
