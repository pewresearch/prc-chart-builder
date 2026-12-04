/**
 * Preview card media for a chart template in Select Chart step 1.
 *
 * Renders the stored preview image the screenshot pipeline captured. When
 * the template has no image yet, or the image fails to load, the chart type
 * icon stands in.
 */
import { Icon } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { layout } from '@wordpress/icons';

const BLANK_ITEM_NAME = '__blank__';

/**
 * @param {Object}                    props
 * @param {Object}                    props.item         Picker item.
 * @param {import('react').ReactNode} props.fallbackIcon Chart type icon for missing previews.
 * @return {import('react').ReactNode} Card media.
 */
export default function PreviewField({ item, fallbackIcon }) {
	const [hasImageError, setHasImageError] = useState(false);

	if (item.name === BLANK_ITEM_NAME) {
		return (
			<div className="prc-chart-modal__pattern-preview-blank">
				<Icon icon={layout} size={48} />
				<span>{__('Default', 'prc-chart-builder')}</span>
			</div>
		);
	}

	const imageUrl = item.previewUrl || item.previewFullUrl;

	if (!imageUrl || hasImageError) {
		return (
			<div className="prc-chart-modal__pattern-preview-fallback">
				{fallbackIcon}
			</div>
		);
	}

	return (
		<div className="prc-chart-modal__pattern-preview-field">
			<img
				className="prc-chart-modal__template-preview-image"
				src={imageUrl}
				alt=""
				loading="lazy"
				decoding="async"
				onError={() => setHasImageError(true)}
			/>
		</div>
	);
}
