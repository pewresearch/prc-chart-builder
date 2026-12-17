// V2
/**
 * WordPress dependencies
 */
import {
	RangeControl,
	SelectControl,
	ToggleControl,
	__experimentalVStack as VStack,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { formatNum } from '../utils/helpers';
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import { PanelDescription, StyledLabel } from './control-ui';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function TreemapControls({ attributes, setAttributes, initialOpen }) {
	// Viewport-aware attribute management
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const viewportChips = useViewportChips(attributes, setAttributes);

	const treemap = getCurrentValue('treemap') || {};

	return (
		<FocusedPanelBody
			panelId="treemap"
			title={__('Treemap configuration')}
			initialOpen={initialOpen}
		>
			<VStack spacing={4}>
				{/* Tiling Algorithm */}
				<VStack spacing={2}>
					<SelectControl
						__next40pxDefaultSize
						label={__('Tiling Algorithm')}
						help={__(
							'Controls how the treemap rectangles are arranged.'
						)}
						value={treemap.tile ?? 'squarify'}
						options={[
							{
								value: 'squarify',
								label: 'Squarify (Recommended)',
							},
							{ value: 'binary', label: 'Binary' },
							{ value: 'dice', label: 'Dice (Horizontal)' },
							{ value: 'slice', label: 'Slice (Vertical)' },
							{
								value: 'sliceDice',
								label: 'Slice & Dice (Alternating)',
							},
							{ value: 'resquarify', label: 'Resquarify' },
						]}
						onChange={(value) => {
							updateAttributeForDevice('treemap', {
								tile: value,
							});
						}}
					/>
					{viewportChips('treemap', 'tile')}
				</VStack>

				{/* Spacing Section */}
				<PanelDescription>
					<StyledLabel>Spacing</StyledLabel>
				</PanelDescription>

				<VStack spacing={2}>
					<NumberControl
						isDragEnabled={false}
						label={__('Inner Padding (px)')}
						help={__(
							'Spacing between sibling rectangles within a group.'
						)}
						withInputField
						min={0}
						max={20}
						step={1}
						value={treemap.paddingInner ?? 2}
						onChange={(value) => {
							updateAttributeForDevice('treemap', {
								paddingInner: formatNum(value, 'integer'),
							});
						}}
					/>
					{viewportChips('treemap', 'paddingInner')}
				</VStack>

				<VStack spacing={2}>
					<NumberControl
						isDragEnabled={false}
						label={__('Outer Padding (px)')}
						help={__('Spacing between parent and child nodes.')}
						withInputField
						min={0}
						max={20}
						step={1}
						value={treemap.paddingOuter ?? 4}
						onChange={(value) => {
							updateAttributeForDevice('treemap', {
								paddingOuter: formatNum(value, 'integer'),
							});
						}}
					/>
					{viewportChips('treemap', 'paddingOuter')}
				</VStack>

				{/* Stroke Section */}
				<PanelDescription>
					<StyledLabel>Stroke</StyledLabel>
				</PanelDescription>

				<VStack spacing={2}>
					<NumberControl
						isDragEnabled={false}
						label={__('Stroke Width (px)')}
						help={__('Width of the border around each rectangle.')}
						withInputField
						min={0}
						max={10}
						step={0.5}
						value={treemap.rectStrokeWidth ?? 2}
						onChange={(value) => {
							updateAttributeForDevice('treemap', {
								rectStrokeWidth: formatNum(value, 'float'),
							});
						}}
					/>
					{viewportChips('treemap', 'rectStrokeWidth')}
				</VStack>

				<VStack spacing={2}>
					<NumberControl
						isDragEnabled={false}
						label={__('Border Radius (px)')}
						help={__('Corner rounding for treemap rectangles.')}
						withInputField
						min={0}
						max={20}
						step={1}
						value={treemap.borderRadius ?? 0}
						onChange={(value) => {
							updateAttributeForDevice('treemap', {
								borderRadius: formatNum(value, 'integer'),
							});
						}}
					/>
					{viewportChips('treemap', 'borderRadius')}
				</VStack>

				{/* Opacity Section */}
				<PanelDescription>
					<StyledLabel>Opacity</StyledLabel>
				</PanelDescription>

				<VStack spacing={2}>
					<ToggleControl
						label={__('Scale Opacity by Value')}
						help={__(
							'When enabled, rectangles within each group will have varying opacity based on their value — larger values appear more opaque.'
						)}
						checked={treemap.scaleOpacity ?? false}
						onChange={() => {
							updateAttributeForDevice('treemap', {
								scaleOpacity: !treemap.scaleOpacity,
							});
						}}
					/>
					{viewportChips('treemap', 'scaleOpacity')}
				</VStack>

				{treemap.scaleOpacity && (
					<>
						<VStack spacing={2}>
							<RangeControl
								__next40pxDefaultSize
								label={__('Min Opacity')}
								min={0}
								max={1}
								step={0.05}
								value={treemap.opacityRange?.[0] ?? 0.4}
								onChange={(value) => {
									updateAttributeForDevice('treemap', {
										opacityRange: [
											value,
											treemap.opacityRange?.[1] ?? 1,
										],
									});
								}}
							/>
							{viewportChips('treemap', 'opacityRange')}
						</VStack>

						<VStack spacing={2}>
							<RangeControl
								__next40pxDefaultSize
								label={__('Max Opacity')}
								min={0}
								max={1}
								step={0.05}
								value={treemap.opacityRange?.[1] ?? 1}
								onChange={(value) => {
									updateAttributeForDevice('treemap', {
										opacityRange: [
											treemap.opacityRange?.[0] ?? 0.4,
											value,
										],
									});
								}}
							/>
						</VStack>
					</>
				)}
			</VStack>
		</FocusedPanelBody>
	);
}

export default TreemapControls;
