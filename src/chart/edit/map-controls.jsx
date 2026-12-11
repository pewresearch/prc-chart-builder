/* eslint-disable max-lines */
/* eslint-disable max-lines-per-function */
/**
 * WordPress dependencies
 */
import {
	Flex,
	FlexItem,
	PanelBody,
	RangeControl,
	SelectControl,
	ToggleControl,
	__experimentalVStack as VStack,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

/**
 * PRC dependencies
 */
import { MAP_REGION_PRESETS } from '@prc/charting-library';

/**
 * Internal dependencies
 */
import {
	BUBBLE_MAP_CHART_TYPES,
	SPIKE_MAP_CHART_TYPES,
} from '../utils/chart-types';
import { formatNum } from '../utils/helpers';
import { useFocusedPanel } from './hooks/inspector-focus-context';
import { useViewportAttributes } from './hooks/use-viewport-attributes';
import { StyledLabel, Help } from './control-ui';
import ChartPanelColorSettings from './chart-panel-color-settings';
import MapStyleControls from './map-style-controls';

// Map projection presets — single source of truth lives in
// `@prc/charting-utilities` (MAP_REGION_PRESETS).
const MAP_PROJECTION_PRESETS = MAP_REGION_PRESETS;

function MapControls({ attributes, setAttributes }) {
	// Viewport-aware attribute management
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const { isOpen, panelRef, onToggle } = useFocusedPanel('map');

	const layout = getCurrentValue('layout') || {};
	const { type: chartType } = layout;

	// dataRender is not viewport-aware — read directly from attributes
	const dataRender = attributes.dataRender || {};
	const isBubbleMode = dataRender.mapStyle === 'bubble';
	const isSpikeMode = dataRender.mapStyle === 'spike';

	const spike = getCurrentValue('map', 'spike') || {};
	const updateSpike = (patch) =>
		updateAttributeForDevice('map', { spike: { ...spike, ...patch } });

	// Handler for preset selection
	const handlePresetChange = (presetKey) => {
		const preset = MAP_PROJECTION_PRESETS[presetKey];
		if (!preset) return;

		// If custom is selected, don't change the projection values
		if (presetKey === 'custom') {
			updateAttributeForDevice('map', {
				projectionPreset: 'custom',
			});
			return;
		}

		// Apply preset values AND set topology region to match (viewport-aware)
		updateAttributeForDevice('map', {
			projectionPreset: presetKey,
			topologyRegion: presetKey,
			centerLongitude: preset.centerLongitude,
			centerLatitude: preset.centerLatitude,
			rotateLambda: preset.rotateLambda,
			rotatePhi: preset.rotatePhi,
			rotateGamma: preset.rotateGamma,
			customScale: preset.customScale,
		});
	};

	// Orthographic globe config lives under `map.globe`; merge partial updates.
	const globe = getCurrentValue('map', 'globe') || {};
	const updateGlobe = (updates) =>
		updateAttributeForDevice('map', { globe: { ...globe, ...updates } });

	return (
		<div ref={panelRef}>
			<PanelBody title={__('Map')} opened={isOpen} onToggle={onToggle}>
				<VStack spacing={4}>
					<VStack spacing={2}>
						<MapStyleControls
							chartType={chartType}
							dataRender={dataRender}
							io={attributes.io}
							setAttributes={setAttributes}
						/>
						{'map-usa-counties' === chartType && (
							<>
								<ToggleControl
									label={__('Show State Boundaries')}
									checked={getCurrentValue(
										'map',
										'showStateBoundaries'
									)}
									onChange={(newValue) =>
										updateAttributeForDevice('map', {
											showStateBoundaries: newValue,
										})
									}
									help={__(
										'If active, the map will show state boundaries. This is only available for the US country map.'
									)}
								/>
								<ToggleControl
									label={__('Show County Boundaries')}
									checked={getCurrentValue(
										'map',
										'showCountyBoundaries'
									)}
									onChange={(newValue) =>
										updateAttributeForDevice('map', {
											showCountyBoundaries: newValue,
										})
									}
									help={__(
										'If active, the map will show county boundaries. This is only available for the US country map.'
									)}
								/>
							</>
						)}
						{('map-usa-block' === chartType ||
							'map-usa-hex' === chartType) && (
							<ToggleControl
								label={__('Show District of Columbia')}
								checked={
									getCurrentValue(
										'map',
										'showDistrictOfColumbia'
									) ?? true
								}
								onChange={(newValue) =>
									updateAttributeForDevice('map', {
										showDistrictOfColumbia: newValue,
									})
								}
								help={__(
									'Turn off to show only the 50 states. The data table does not need a District of Columbia row.'
								)}
							/>
						)}
						<ChartPanelColorSettings
							__experimentalHasMultipleOrigins
							__experimentalIsRenderedInSidebar
							title={__('Map Styles')}
							initialOpen
							colorSettings={[
								{
									value: getCurrentValue(
										'map',
										'pathBackgroundFill'
									),
									onChange: (value) =>
										updateAttributeForDevice('map', {
											pathBackgroundFill: value ?? '',
										}),
									label: __('Background Fill'),
									contrast: false,
								},
								{
									value: getCurrentValue('map', 'pathStroke'),
									onChange: (value) =>
										updateAttributeForDevice('map', {
											pathStroke: value ?? '',
										}),
									label: __('Stroke'),
									contrast: false,
								},
							]}
						/>
						<NumberControl
							isDragEnabled={false}
							label={__('Stroke Width')}
							value={getCurrentValue('map', 'pathStrokeWidth')}
							onChange={(value) =>
								updateAttributeForDevice('map', {
									pathStrokeWidth: formatNum(value, 'float'),
								})
							}
							min={0.1}
							max={10}
							step={0.1}
						/>
					</VStack>
					{/* Bubble mode controls — visible when Map Style is set to Bubble */}
					{BUBBLE_MAP_CHART_TYPES.includes(chartType) &&
						isBubbleMode && (
							<>
								<VStack spacing={2}>
									<StyledLabel>
										{__('Radius Range')}
									</StyledLabel>
									<Flex>
										<FlexItem
											style={{
												width: '50%',
												marginBottom: '0px',
											}}
										>
											<NumberControl
												isDragEnabled={false}
												label={__('Min (px)')}
												value={
													getCurrentValue(
														'map',
														'bubble'
													)?.minRadius ?? 4
												}
												onChange={(value) => {
													const bubble =
														getCurrentValue(
															'map',
															'bubble'
														) || {};
													updateAttributeForDevice(
														'map',
														{
															bubble: {
																...bubble,
																minRadius:
																	parseFloat(
																		value
																	) || 4,
															},
														}
													);
												}}
											/>
										</FlexItem>
										<FlexItem
											style={{
												width: '50%',
												marginBottom: '0px',
											}}
										>
											<NumberControl
												isDragEnabled={false}
												label={__('Max (px)')}
												value={
													getCurrentValue(
														'map',
														'bubble'
													)?.maxRadius ?? 24
												}
												onChange={(value) => {
													const bubble =
														getCurrentValue(
															'map',
															'bubble'
														) || {};
													updateAttributeForDevice(
														'map',
														{
															bubble: {
																...bubble,
																maxRadius:
																	parseFloat(
																		value
																	) || 24,
															},
														}
													);
												}}
											/>
										</FlexItem>
									</Flex>
									<Help>
										{__(
											'Square-root scaled — circle area is proportional to value.'
										)}
									</Help>
								</VStack>
								<VStack spacing={2}>
									<RangeControl
										__next40pxDefaultSize
										label={__('Opacity')}
										value={
											getCurrentValue('map', 'bubble')
												?.opacity ?? 0.7
										}
										min={0}
										max={1}
										step={0.05}
										onChange={(value) => {
											const bubble =
												getCurrentValue(
													'map',
													'bubble'
												) || {};
											updateAttributeForDevice('map', {
												bubble: {
													...bubble,
													opacity: value,
												},
											});
										}}
									/>
								</VStack>
							</>
						)}
					{/* Spike mode controls — visible when Map Style is set to Spike */}
					{SPIKE_MAP_CHART_TYPES.includes(chartType) &&
						isSpikeMode && (
							<>
								<VStack spacing={2}>
									<Flex>
										<FlexItem
											style={{
												width: '50%',
												marginBottom: '0px',
											}}
										>
											<NumberControl
												isDragEnabled={false}
												label={__('Max Height (px)')}
												value={spike.maxHeight ?? 60}
												min={1}
												onChange={(value) =>
													updateSpike({
														maxHeight:
															parseFloat(value) ||
															60,
													})
												}
											/>
										</FlexItem>
										<FlexItem
											style={{
												width: '50%',
												marginBottom: '0px',
											}}
										>
											<NumberControl
												isDragEnabled={false}
												label={__('Base Width (px)')}
												value={spike.width ?? 7}
												min={1}
												onChange={(value) =>
													updateSpike({
														width:
															parseFloat(value) ||
															7,
													})
												}
											/>
										</FlexItem>
									</Flex>
									<Help>
										{__(
											'Linear scaled \u2014 spike height is proportional to value. The tallest spike takes the max height.'
										)}
									</Help>
								</VStack>
								<VStack spacing={2}>
									<RangeControl
										__next40pxDefaultSize
										label={__('Opacity')}
										value={spike.opacity ?? 0.3}
										min={0}
										max={1}
										step={0.05}
										onChange={(value) =>
											updateSpike({ opacity: value })
										}
									/>
								</VStack>
							</>
						)}
					{/* Projection Controls - for World Map (Robinson + orthographic globe) */}
					{('map-world' === chartType ||
						'map-world-orthographic' === chartType) && (
						<>
							<VStack spacing={2}>
								<SelectControl
									__next40pxDefaultSize
									label={__('Select Region')}
									value={
										getCurrentValue(
											'map',
											'projectionPreset'
										) || 'default'
									}
									options={Object.entries(
										MAP_PROJECTION_PRESETS
									).map(([key, value]) => ({
										label: value.label,
										value: key,
									}))}
									onChange={handlePresetChange}
									help={__(
										'Choose a region preset or select "Custom" to manually adjust projection settings.'
									)}
								/>
							</VStack>
							<VStack spacing={2}>
								<p
									style={{
										fontSize: '12px',
										marginBottom: '12px',
										color: '#757575',
									}}
								>
									{__(
										'Adjust the map view to focus on specific regions. Use center to position, rotate to orient, and scale to zoom.'
									)}
								</p>
								<NumberControl
									isDragEnabled={false}
									label={__('Center Longitude')}
									value={getCurrentValue(
										'map',
										'centerLongitude'
									)}
									onChange={(value) =>
										updateAttributeForDevice('map', {
											projectionPreset: 'custom',
											centerLongitude: formatNum(
												value,
												'float'
											),
										})
									}
									min={-180}
									max={180}
									step={1}
									help={__(
										'Longitude: -180 to 180 (0 = Prime Meridian)'
									)}
								/>
								<NumberControl
									isDragEnabled={false}
									label={__('Center Latitude')}
									value={getCurrentValue(
										'map',
										'centerLatitude'
									)}
									onChange={(value) =>
										updateAttributeForDevice('map', {
											projectionPreset: 'custom',
											centerLatitude: formatNum(
												value,
												'float'
											),
										})
									}
									min={-90}
									max={90}
									step={1}
									help={__(
										'Latitude: -90 to 90 (0 = Equator)'
									)}
								/>
							</VStack>
							<VStack spacing={2}>
								<NumberControl
									isDragEnabled={false}
									label={__('Rotate Lambda (Yaw)')}
									value={getCurrentValue(
										'map',
										'rotateLambda'
									)}
									onChange={(value) =>
										updateAttributeForDevice('map', {
											projectionPreset: 'custom',
											rotateLambda: formatNum(
												value,
												'float'
											),
										})
									}
									min={-180}
									max={180}
									step={1}
									help={__(
										'Horizontal rotation around vertical axis'
									)}
								/>
								<NumberControl
									isDragEnabled={false}
									label={__('Rotate Phi (Pitch)')}
									value={getCurrentValue('map', 'rotatePhi')}
									onChange={(value) =>
										updateAttributeForDevice('map', {
											projectionPreset: 'custom',
											rotatePhi: formatNum(
												value,
												'float'
											),
										})
									}
									min={-180}
									max={180}
									step={1}
									help={__(
										'Vertical rotation around horizontal axis'
									)}
								/>
								<NumberControl
									isDragEnabled={false}
									label={__('Rotate Gamma (Roll)')}
									value={getCurrentValue(
										'map',
										'rotateGamma'
									)}
									onChange={(value) =>
										updateAttributeForDevice('map', {
											projectionPreset: 'custom',
											rotateGamma: formatNum(
												value,
												'float'
											),
										})
									}
									min={-180}
									max={180}
									step={1}
									help={__('Axial rotation')}
								/>
							</VStack>
							<VStack spacing={2}>
								<NumberControl
									isDragEnabled={false}
									label={__('Custom Scale Multiplier')}
									value={getCurrentValue(
										'map',
										'customScale'
									)}
									onChange={(value) =>
										updateAttributeForDevice('map', {
											projectionPreset: 'custom',
											customScale: formatNum(
												value,
												'float'
											),
										})
									}
									min={0.1}
									max={10}
									step={0.1}
									help={__(
										'Scale multiplier: 1 = default, >1 = zoom in, <1 = zoom out'
									)}
								/>
							</VStack>
							{'map-world' === chartType && (
								<VStack spacing={2}>
									<ToggleControl
										label={__('Enable Interactive Zoom')}
										checked={getCurrentValue(
											'map',
											'zoomActive'
										)}
										onChange={(newValue) =>
											updateAttributeForDevice('map', {
												zoomActive: newValue,
											})
										}
										help={__(
											'Allow users to zoom and pan the map interactively'
										)}
									/>
								</VStack>
							)}
						</>
					)}
					{/* Globe Appearance Controls - orthographic world map only */}
					{'map-world-orthographic' === chartType && (
						<VStack spacing={2}>
							<ToggleControl
								label={__('Show Graticule')}
								checked={globe.showGraticule ?? true}
								onChange={(value) =>
									updateGlobe({ showGraticule: value })
								}
								help={__(
									'Display latitude and longitude grid lines on the globe.'
								)}
							/>
							<ChartPanelColorSettings
								__experimentalHasMultipleOrigins
								__experimentalIsRenderedInSidebar
								title={__('Globe Colors')}
								initialOpen
								colorSettings={[
									{
										value: globe.sphereFill ?? '',
										onChange: (value) =>
											updateGlobe({
												sphereFill: value ?? '',
											}),
										label: __('Ocean Fill'),
										contrast: false,
									},
									{
										value: globe.graticuleStroke ?? '',
										onChange: (value) =>
											updateGlobe({
												graticuleStroke: value ?? '',
											}),
										label: __('Graticule Stroke'),
										contrast: false,
									},
								]}
							/>
						</VStack>
					)}
					{/* Globe Interaction Controls - orthographic world map only */}
					{'map-world-orthographic' === chartType && (
						<VStack spacing={2}>
							<ToggleControl
								label={__('Drag to Rotate')}
								checked={globe.dragToRotate ?? true}
								onChange={(value) =>
									updateGlobe({ dragToRotate: value })
								}
								help={__(
									'Allow visitors to click and drag to spin the globe.'
								)}
							/>
							<ToggleControl
								label={__('Auto-Spin')}
								checked={globe.autoSpin ?? false}
								onChange={(value) =>
									updateGlobe({ autoSpin: value })
								}
								help={__(
									'Continuously rotate the globe automatically. Disabled when the visitor prefers reduced motion unless they press play.'
								)}
							/>
							{(globe.autoSpin ?? false) && (
								<NumberControl
									isDragEnabled={false}
									label={__('Spin Speed')}
									value={globe.spinSpeed ?? 0.2}
									onChange={(value) =>
										updateGlobe({
											spinSpeed: formatNum(
												value,
												'float'
											),
										})
									}
									min={0.05}
									max={2}
									step={0.05}
									help={__(
										'Degrees of rotation per animation frame.'
									)}
								/>
							)}
							<ToggleControl
								label={__('Show Play/Pause Control')}
								checked={globe.showPlayPause ?? true}
								onChange={(value) =>
									updateGlobe({ showPlayPause: value })
								}
								help={__(
									'Display a play/pause button for visitors to control globe rotation.'
								)}
							/>
							{(globe.showPlayPause ?? true) && (
								<SelectControl
									__next40pxDefaultSize
									label={__('Control Position')}
									value={
										globe.playPausePosition ??
										'bottom-right'
									}
									options={[
										{
											label: __('Bottom left'),
											value: 'bottom-left',
										},
										{
											label: __('Bottom right'),
											value: 'bottom-right',
										},
									]}
									onChange={(value) =>
										updateGlobe({
											playPausePosition: value,
										})
									}
								/>
							)}
						</VStack>
					)}
					{/* TODO: this doesn't quite work yet */}
					{/* {'map-usa-block' === chartType && (
					<VStack spacing={2}>
						<NumberControl isDragEnabled={false}
							label={__('State Block Size')}
							value={mapBlockRectSize}
							onChange={(value) =>
								setAttributes({
									mapBlockRectSize: formatNum(
										value,
										'integer'
									),
								})
							}
							min={1}
							step={1}
						/>
					</VStack>
				)} */}
				</VStack>
			</PanelBody>
		</div>
	);
}

export default MapControls;
