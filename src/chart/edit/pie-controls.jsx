// V2
/**
 * WordPress dependencies
 */
import {
	SelectControl,
	ToggleControl,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { formatNum } from '../utils/helpers';
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import { PanelDescription, StyledLabel, WidePanelItem } from './control-ui';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function PieControls({ attributes, setAttributes, clientId, initialOpen }) {
	// Viewport-aware attribute management
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const viewportChips = useViewportChips(attributes, setAttributes);

	const pie = getCurrentValue('pie') || {};
	const dataRender = attributes.dataRender || {};
	const groupBreaksActive = dataRender.groupBreaksActive || false;

	return (
		<FocusedPanelBody
			panelId="pie"
			title={__('Pie configuration')}
			initialOpen={initialOpen}
		>
			<ToolsPanel
				label={__('Attributes')}
				panelId={clientId}
				style={{
					paddingLeft: '0',
					paddingRight: '0',
				}}
			>
				<WidePanelItem
					hasValue={() => true}
					label={__('Category Labels')}
					isShownByDefault
					panelId={clientId}
				>
					<ToggleControl
						label={__('Show Category Labels')}
						help={__(
							'Display category labels outside the pie slices.'
						)}
						checked={pie.showCategoryLabels ?? true}
						onChange={() => {
							updateAttributeForDevice('pie', {
								showCategoryLabels: !pie.showCategoryLabels,
							});
						}}
					/>
					{viewportChips('pie', 'showCategoryLabels')}
				</WidePanelItem>

				<WidePanelItem
					hasValue={() => true}
					label={__('Stroke')}
					isShownByDefault
					panelId={clientId}
				>
					<ToggleControl
						label={__('Show Slice Stroke')}
						help={__(
							'Add a stroke around each pie slice for separation.'
						)}
						checked={pie.hasPathStroke ?? false}
						onChange={() => {
							updateAttributeForDevice('pie', {
								hasPathStroke: !pie.hasPathStroke,
							});
						}}
					/>
					{viewportChips('pie', 'hasPathStroke')}
					{pie.hasPathStroke && (
						<>
							<NumberControl
								isDragEnabled={false}
								label={__('Stroke Width')}
								withInputField
								min={0}
								max={10}
								step={0.5}
								value={pie.pathStrokeWidth ?? 1}
								onChange={(value) => {
									updateAttributeForDevice('pie', {
										pathStrokeWidth: formatNum(
											value,
											'float'
										),
									});
								}}
							/>
							{viewportChips('pie', 'pathStrokeWidth')}
						</>
					)}
				</WidePanelItem>

				{/* Group Breaks Section - only shown when group breaks is active */}
				{groupBreaksActive && (
					<>
						<PanelDescription>
							<StyledLabel>Slice Grouping</StyledLabel>
						</PanelDescription>
						<WidePanelItem
							hasValue={() => true}
							label={__('Explode Offset')}
							isShownByDefault
							panelId={clientId}
						>
							<NumberControl
								isDragEnabled={false}
								label={__('Explode Offset (pixels)')}
								help={__(
									'How far to push grouped slices outward from the center. Higher values create more separation between groups.'
								)}
								withInputField
								step={1}
								min={0}
								max={50}
								value={pie.groupGapAngle ?? 10}
								onChange={(value) => {
									updateAttributeForDevice('pie', {
										groupGapAngle: formatNum(
											value,
											'integer'
										),
									});
								}}
							/>
							{viewportChips('pie', 'groupGapAngle')}
						</WidePanelItem>

						<WidePanelItem
							hasValue={() => true}
							label={__('Group Separator Arcs')}
							isShownByDefault
							panelId={clientId}
						>
							<ToggleControl
								label={__('Show Group Separator Arcs')}
								help={__(
									'Display arc lines tracing the circumference of each group.'
								)}
								checked={pie.showGroupArcs ?? false}
								onChange={() => {
									updateAttributeForDevice('pie', {
										showGroupArcs: !pie.showGroupArcs,
									});
								}}
							/>
							{viewportChips('pie', 'showGroupArcs')}
							{pie.showGroupArcs && (
								<>
									<NumberControl
										isDragEnabled={false}
										label={__('Arc Stroke Width')}
										withInputField
										min={0.5}
										max={5}
										step={0.5}
										value={
											pie.groupArcStyle?.strokeWidth ?? 1
										}
										onChange={(value) => {
											updateAttributeForDevice('pie', {
												groupArcStyle: {
													...pie.groupArcStyle,
													strokeWidth: formatNum(
														value,
														'float'
													),
												},
											});
										}}
									/>
									{viewportChips(
										'pie',
										'groupArcStyle.strokeWidth'
									)}
									<SelectControl
										__next40pxDefaultSize
										label={__('Arc Line Style')}
										value={
											pie.groupArcStyle
												?.strokeDasharray || '4,4'
										}
										options={[
											{
												value: 'none',
												label: 'Solid',
											},
											{
												value: '4,4',
												label: 'Dashed',
											},
											{
												value: '2,2',
												label: 'Dotted',
											},
											{
												value: '8,4',
												label: 'Long Dash',
											},
										]}
										onChange={(value) => {
											updateAttributeForDevice('pie', {
												groupArcStyle: {
													...pie.groupArcStyle,
													strokeDasharray: value,
												},
											});
										}}
									/>
									{viewportChips(
										'pie',
										'groupArcStyle.strokeDasharray'
									)}
								</>
							)}
						</WidePanelItem>
					</>
				)}
			</ToolsPanel>
		</FocusedPanelBody>
	);
}

export default PieControls;
