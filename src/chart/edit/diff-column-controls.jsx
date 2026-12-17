/* eslint-disable max-lines-per-function */
/**
 * WordPress dependencies
 */
import {
	SelectControl,
	TextControl,
	ToggleControl,
	__experimentalToolsPanel as ToolsPanel,
	__experimentalNumberControl as NumberControl,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';
/**
 * Internal dependencies
 */
import { useViewportChips } from '../../shared/wizard-ui/viewport-override-chips';
import { formatNum } from '../utils/helpers';
import ChartPanelColorSettings from './chart-panel-color-settings';
import { WidePanelItem } from './control-ui';
import FocusedPanelBody from './focused-panel-body';
import { useViewportAttributes } from './hooks/use-viewport-attributes';

function DiffColumnControls({ attributes, setAttributes, clientId }) {
	// Viewport-aware attribute management
	const { getCurrentValue, updateAttributeForDevice } = useViewportAttributes(
		attributes,
		setAttributes
	);
	const viewportChips = useViewportChips(attributes, setAttributes);

	return (
		<FocusedPanelBody
			panelId="diffColumn"
			title={__('Additional column configuration')}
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
					label={__('Column Header')}
					isShownByDefault
					panelId={clientId}
				>
					<TextControl
						__next40pxDefaultSize
						label={__('Column Header')}
						value={getCurrentValue('diffColumn', 'columnHeader')}
						onChange={(value) => {
							updateAttributeForDevice('diffColumn', {
								columnHeader: value,
							});
						}}
					/>
					{viewportChips('diffColumn', 'columnHeader')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => true}
					label={__('Column Width')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Column Width')}
						withInputField
						min={0}
						value={parseInt(
							getCurrentValue('diffColumn', 'style')?.width || 0,
							10
						)}
						onChange={(value) => {
							const currentStyle =
								getCurrentValue('diffColumn', 'style') || {};
							updateAttributeForDevice('diffColumn', {
								style: {
									...currentStyle,
									width: formatNum(value, 'integer'),
								},
							});
						}}
					/>
					{viewportChips('diffColumn', 'style.width')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => true}
					label={__('Column Gap')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Column Gap')}
						withInputField
						step={1}
						value={parseInt(
							getCurrentValue('diffColumn', 'style')
								?.marginLeft || 0,
							10
						)}
						onChange={(value) => {
							const currentStyle =
								getCurrentValue('diffColumn', 'style') || {};
							updateAttributeForDevice('diffColumn', {
								style: {
									...currentStyle,
									marginLeft: formatNum(value, 'integer'),
								},
							});
						}}
					/>
					{viewportChips('diffColumn', 'style.marginLeft')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => true}
					label={__('Height Offset')}
					isShownByDefault
					panelId={clientId}
				>
					<NumberControl
						isDragEnabled={false}
						label={__('Height Offset')}
						withInputField
						min={0}
						value={parseInt(
							getCurrentValue('diffColumn', 'style')
								?.heightOffset || 0,
							10
						)}
						onChange={(value) => {
							const currentStyle =
								getCurrentValue('diffColumn', 'style') || {};
							updateAttributeForDevice('diffColumn', {
								style: {
									...currentStyle,
									heightOffset: formatNum(value, 'integer'),
								},
							});
						}}
					/>
					{viewportChips('diffColumn', 'style.heightOffset')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => true}
					label={__('Column Appearance')}
					isShownByDefault
					panelId={clientId}
				>
					<SelectControl
						__next40pxDefaultSize
						label={__('Column Appearance')}
						value={
							getCurrentValue('diffColumn', 'style')
								?.fontAppearance
						}
						options={[
							{
								label: __('Default'),
								value: 'default',
							},
							{
								label: __('Bold'),
								value: 'bold',
							},
							{
								label: __('Italic'),
								value: 'italic',
							},
							{
								label: __('Bold Italic'),
								value: 'bold-italic',
							},
						]}
						onChange={(value) => {
							const currentStyle =
								getCurrentValue('diffColumn', 'style') || {};
							updateAttributeForDevice('diffColumn', {
								style: {
									...currentStyle,
									fontAppearance: value,
									fontWeight:
										value === 'bold' ||
										value === 'bold-italic'
											? 'bold'
											: 'normal',
									fontStyle:
										value === 'italic' ||
										value === 'bold-italic'
											? 'italic'
											: 'normal',
								},
							});
						}}
					/>
					{viewportChips('diffColumn', 'style.fontAppearance')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => true}
					label={__('Column Colors')}
					isShownByDefault
					panelId={clientId}
				>
					<ChartPanelColorSettings
						__experimentalHasMultipleOrigins
						__experimentalIsRenderedInSidebar
						title={__('Column Colors')}
						initialOpen
						colorSettings={[
							{
								value: getCurrentValue('diffColumn', 'style')
									?.headerFill,
								onChange: (value) => {
									const currentStyle =
										getCurrentValue(
											'diffColumn',
											'style'
										) || {};
									updateAttributeForDevice('diffColumn', {
										style: {
											...currentStyle,
											headerFill: value ?? '',
										},
									});
								},
								label: __('Header Text Color'),
								contrast: 'text',
							},
							{
								value: getCurrentValue('diffColumn', 'style')
									?.fill,
								onChange: (value) => {
									const currentStyle =
										getCurrentValue(
											'diffColumn',
											'style'
										) || {};
									updateAttributeForDevice('diffColumn', {
										style: {
											...currentStyle,
											fill: value ?? '',
										},
									});
								},
								label: __('Cell Text Color'),
								contrast: 'text',
							},
							{
								value: getCurrentValue('diffColumn', 'style')
									?.rectFill,
								onChange: (value) => {
									const currentStyle =
										getCurrentValue(
											'diffColumn',
											'style'
										) || {};
									updateAttributeForDevice('diffColumn', {
										style: {
											...currentStyle,
											rectFill: value ?? '',
										},
									});
								},
								label: __('Background Color'),
								contrast: false,
							},
						]}
					/>
					{viewportChips('diffColumn', 'style.headerFill')}
					{viewportChips('diffColumn', 'style.fill')}
					{viewportChips('diffColumn', 'style.rectFill')}
				</WidePanelItem>
				<WidePanelItem
					hasValue={() => true}
					label={__('Text Outline')}
					isShownByDefault
					panelId={clientId}
				>
					<ToggleControl
						label={__('Header Text Outline', 'prc-chart-builder')}
						help={__(
							'Adds a contrasting outline behind the header text.',
							'prc-chart-builder'
						)}
						checked={
							getCurrentValue('diffColumn', 'style')
								?.headerTextOutline ?? false
						}
						onChange={(value) => {
							const currentStyle =
								getCurrentValue('diffColumn', 'style') || {};
							updateAttributeForDevice('diffColumn', {
								style: {
									...currentStyle,
									headerTextOutline: value,
								},
							});
						}}
					/>
					{viewportChips('diffColumn', 'style.headerTextOutline')}
					<ToggleControl
						label={__('Cell Text Outline', 'prc-chart-builder')}
						help={__(
							'Adds a contrasting outline behind cell text to improve readability.',
							'prc-chart-builder'
						)}
						checked={
							getCurrentValue('diffColumn', 'style')
								?.textOutline ?? false
						}
						onChange={(value) => {
							const currentStyle =
								getCurrentValue('diffColumn', 'style') || {};
							updateAttributeForDevice('diffColumn', {
								style: {
									...currentStyle,
									textOutline: value,
								},
							});
						}}
					/>
					{viewportChips('diffColumn', 'style.textOutline')}
				</WidePanelItem>
			</ToolsPanel>
		</FocusedPanelBody>
	);
}

export default DiffColumnControls;
