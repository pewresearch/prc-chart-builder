/**
 * WordPress dependencies
 */
import {
	SelectControl,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { useMemo } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import FocusedPanelBody from './focused-panel-body';
import { formatNum } from '../utils/helpers';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function BeeSwarmControls({ attributes, setAttributes, initialOpen }) {
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const viewportChips = useViewportChips(attributes, setAttributes);

	const io = attributes.io || {};
	const dataRender = attributes.dataRender || {};
	const layoutMode = getCurrentValue('beeSwarm', 'layoutMode') || 'dodge';

	const columnOptions = useMemo(
		() => [
			{ value: '', label: __('— None —') },
			...(io.availableCategories || []).map((col) => ({
				value: col,
				label: col,
			})),
		],
		[io.availableCategories]
	);

	return (
		<FocusedPanelBody
			panelId="beeSwarm"
			title={__('Beeswarm')}
			initialOpen={initialOpen}
		>
			<SelectControl
				__next40pxDefaultSize
				label={__('Layout')}
				value={layoutMode}
				options={[
					{ label: __('Dodge (precise)'), value: 'dodge' },
					{ label: __('Force (clustered)'), value: 'force' },
				]}
				onChange={(value) => {
					const current = getCurrentValue('beeSwarm') || {};
					updateAttributeForDevice('beeSwarm', {
						...current,
						layoutMode: value,
					});
				}}
				help={__(
					'Dodge keeps approximate x positions with configurable spread. Force clusters dots organically and supports group-by centers.'
				)}
			/>
			{viewportChips('beeSwarm', 'layoutMode')}
			{layoutMode === 'dodge' && (
				<>
					<NumberControl
						isDragEnabled={false}
						label={__('Swarm spread')}
						value={getCurrentValue('beeSwarm', 'swarmSpread') ?? 24}
						min={0}
						max={80}
						step={1}
						onChange={(value) => {
							const current = getCurrentValue('beeSwarm') || {};
							updateAttributeForDevice('beeSwarm', {
								...current,
								swarmSpread: formatNum(value, 'integer'),
							});
						}}
						help={__(
							'How far dots may drift horizontally from their true x value. Higher values form wider pill-shaped clusters; 0 keeps strict vertical stacks.'
						)}
					/>
					{viewportChips('beeSwarm', 'swarmSpread')}
				</>
			)}
			{layoutMode === 'force' && (
				<>
					<SelectControl
						__next40pxDefaultSize
						label={__('Group by')}
						value={getCurrentValue('beeSwarm', 'groupBy') || ''}
						options={columnOptions}
						onChange={(value) => {
							const current = getCurrentValue('beeSwarm') || {};
							updateAttributeForDevice('beeSwarm', {
								...current,
								groupBy: value || null,
							});
						}}
						help={__(
							'Optional column for vertical cluster centers. Defaults to the color-by-group column when set.'
						)}
					/>
					{viewportChips('beeSwarm', 'groupBy')}
					<NumberControl
						isDragEnabled={false}
						label={__('Force strength')}
						value={
							getCurrentValue('beeSwarm', 'forceStrength') ?? 0.1
						}
						min={0.01}
						max={1}
						step={0.01}
						onChange={(value) => {
							const current = getCurrentValue('beeSwarm') || {};
							updateAttributeForDevice('beeSwarm', {
								...current,
								forceStrength: formatNum(value, 'float'),
							});
						}}
					/>
					{viewportChips('beeSwarm', 'forceStrength')}
				</>
			)}
			{dataRender.groupBreaksCategory && (
				<p
					style={{
						fontSize: '12px',
						color: '#757575',
						marginTop: '8px',
					}}
				>
					{__(
						'Color-by-group uses the Group column in Data settings.'
					)}
				</p>
			)}
		</FocusedPanelBody>
	);
}

export default BeeSwarmControls;
