/**
 * WordPress dependencies
 */
import {
	TextareaControl,
	TextControl,
	ToggleControl,
	__experimentalVStack as VStack,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

import LabelWithTip from '../../shared/wizard-ui/label-with-tip';
import ViewportOverrideChips from '../../shared/wizard-ui/viewport-override-chips';
import { generateDefaultAltText } from '../utils/helpers';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function TextFieldControls({ attributes, setAttributes, curated = false }) {
	// Viewport-aware attribute management
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const viewportChips = (group, path) => (
		<ViewportOverrideChips
			attributes={attributes}
			setAttributes={setAttributes}
			group={group}
			path={path}
		/>
	);

	const metadata = getCurrentValue('metadata') || {};
	const io = attributes.io || {}; // io is not viewport-aware
	const layout = getCurrentValue('layout') || {};

	const { active, title, alt } = metadata;
	const {
		questionWording,
		questionWordingActive,
		isStaticChart,
		staticImageAltText,
	} = io;
	const { type: chartType, horizontalRules } = layout;
	const altTextLabel = __('Alt Text (Accessibility)');
	return (
		<FocusedPanelBody
			panelId="textFields"
			title={__('Text fields')}
			initialOpen={curated}
		>
			<VStack spacing={4}>
				<ToggleControl
					label={__('Text Fields Active')}
					help={__(
						'Enables title, subtitle, note, source, and tag fields for chart.'
					)}
					checked={active}
					onChange={(newValue) => {
						const currentMetadata =
							getCurrentValue('metadata') || {};
						updateAttributeForDevice('metadata', {
							...currentMetadata,
							active: newValue,
						});
					}}
				/>
				{viewportChips('metadata', 'active')}
				{active && (
					<>
						<ToggleControl
							label={__('Show horizontal rules')}
							help={__(
								'Show horizontal rules above and below chart'
							)}
							checked={horizontalRules}
							onChange={(newValue) => {
								const currentLayout =
									getCurrentValue('layout') || {};
								updateAttributeForDevice('layout', {
									...currentLayout,
									horizontalRules: newValue,
								});
							}}
						/>
						{viewportChips('layout', 'horizontalRules')}
						<TextControl
							label={__('Title')}
							__next40pxDefaultSize
							value={getCurrentValue('metadata', 'title')}
							onChange={(val) =>
								updateAttributeForDevice('metadata', {
									title: val,
									alt:
										val.length > 0
											? val
											: generateDefaultAltText(
													chartType,
													val
												),
								})
							}
						/>
						{viewportChips('metadata', 'title')}
						<TextControl
							label={__('Subtitle')}
							__next40pxDefaultSize
							value={getCurrentValue('metadata', 'subtitle')}
							onChange={(val) =>
								updateAttributeForDevice('metadata', {
									subtitle: val,
								})
							}
						/>
						{viewportChips('metadata', 'subtitle')}
						{isStaticChart && (
							<TextareaControl
								label={__('Static Image Alt Text')}
								help="Enter the alt text for the static image"
								value={staticImageAltText}
								onChange={(val) =>
									setAttributes({
										io: {
											...io,
											staticImageAltText: val,
										},
									})
								}
							/>
						)}
						{!isStaticChart && (
							<div>
								<LabelWithTip
									tipLabel={__(
										'Help: alt text',
										'prc-chart-builder'
									)}
									tipText={__(
										'Describe the chart for people who cannot see it. Include the chart type, what it measures and the main finding. If left blank, Chart Builder will use the default text below.',
										'prc-chart-builder'
									)}
								>
									{altTextLabel}
								</LabelWithTip>
								<TextareaControl
									hideLabelFromVision
									label={altTextLabel}
									help={
										alt
											? __('Custom alt text set')
											: `Default: ${generateDefaultAltText(chartType, title)}`
									}
									value={alt}
									onChange={(val) => {
										const currentMetadata =
											getCurrentValue('metadata') || {};
										updateAttributeForDevice('metadata', {
											...currentMetadata,
											alt: val,
										});
									}}
								/>
								{viewportChips('metadata', 'alt')}
							</div>
						)}
						<ToggleControl
							label={__('Question Wording Active')}
							help={__(
								'If active, enables question wording field for chart'
							)}
							checked={questionWordingActive}
							onChange={() =>
								setAttributes({
									io: {
										...io,
										questionWordingActive:
											!questionWordingActive,
									},
								})
							}
						/>
						{Boolean(questionWordingActive) && (
							<>
								<TextareaControl
									label={__('Question Wording')}
									help={__(
										'Optional: Add the question wording for the chart'
									)}
									value={questionWording}
									onChange={(val) =>
										setAttributes({
											io: {
												...io,
												questionWording: val,
											},
										})
									}
								/>
							</>
						)}
						<TextareaControl
							label={__('Note')}
							help="Enter the note for the chart"
							value={getCurrentValue('metadata', 'note')}
							onChange={(val) =>
								updateAttributeForDevice('metadata', {
									note: val,
								})
							}
						/>
						{viewportChips('metadata', 'note')}
						<TextareaControl
							label={__('Source')}
							help="Enter the source of the chart"
							value={getCurrentValue('metadata', 'source')}
							onChange={(val) =>
								updateAttributeForDevice('metadata', {
									source: val,
								})
							}
						/>
						{viewportChips('metadata', 'source')}
						<TextControl
							label={__('Tag')}
							__next40pxDefaultSize
							value={getCurrentValue('metadata', 'tag')}
							onChange={(val) =>
								updateAttributeForDevice('metadata', {
									tag: val,
								})
							}
						/>
						{viewportChips('metadata', 'tag')}
					</>
				)}
			</VStack>
		</FocusedPanelBody>
	);
}

export default TextFieldControls;
