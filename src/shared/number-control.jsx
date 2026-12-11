/**
 * WordPress dependencies
 */
import { __experimentalNumberControl as WPNumberControl } from '@wordpress/components';

export default function NumberControl(props) {
	return <WPNumberControl {...props} isDragEnabled={false} />;
}
