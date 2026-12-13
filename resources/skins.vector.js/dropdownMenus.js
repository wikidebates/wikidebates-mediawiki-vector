/** @interface CheckboxHack */

const
	checkboxHack = /** @type {CheckboxHack} */ require( /** @type {string} */( 'mediawiki.page.ready' ) ).checkboxHack,
	CHECKBOX_HACK_CONTAINER_SELECTOR = '.vector-dropdown',
	CHECKBOX_HACK_CHECKBOX_SELECTOR = '.vector-dropdown-checkbox',
	CHECKBOX_HACK_BUTTON_SELECTOR = '.vector-dropdown-label',
	CHECKBOX_HACK_TARGET_SELECTOR = '.vector-dropdown-content';

/**
 * Enhance dropdownMenu functionality and accessibility using core's checkboxHack.
 *
 * @param {HTMLElement[]|NodeList} [containers]
 */
function dropdownMenus( containers ) {
	// Search for all dropdown containers using the CHECKBOX_HACK_CONTAINER_SELECTOR.
	containers = containers || document.querySelectorAll( CHECKBOX_HACK_CONTAINER_SELECTOR );

	Array.prototype.forEach.call( containers, ( container ) => {
		const
			checkbox = container.querySelector( CHECKBOX_HACK_CHECKBOX_SELECTOR ),
			button = container.querySelector( CHECKBOX_HACK_BUTTON_SELECTOR ),
			target = container.querySelector( CHECKBOX_HACK_TARGET_SELECTOR );

		if ( !( checkbox && button && target ) ) {
			return;
		}

		checkboxHack.bind( window, checkbox, button, target );
	} );
}

/**
 * Create an icon element to be appended inside the anchor tag.
 *
 * @param {HTMLElement|null} menuElement
 * @param {HTMLElement|null} parentElement
 * @param {string|null} id
 *
 * @return {HTMLElement|undefined}
 */
function createIconElement( menuElement, parentElement, id ) {
	// Only the p-personal menu in the user links dropdown supports icons
	const isIconCapable = menuElement &&
		[
			'p-personal',
			'p-personal-sticky-header'
		].indexOf( menuElement.getAttribute( 'id' ) || 'p-unknown' ) > -1;

	if ( !isIconCapable || !parentElement ) {
		return;
	}

	const iconElement = document.createElement( 'span' );
	iconElement.classList.add( 'vector-icon' );

	if ( id ) {
		// The following class allows gadgets developers to style or hide an icon.
		// * mw-ui-icon-vector-gadget-<id>
		// The class is considered stable and should not be removed without
		// a #user-notice.
		iconElement.classList.add( 'mw-ui-icon-vector-gadget-' + id );
	}

	return iconElement;
}

/**
 * Calculate the available width for adding links in the veiws menu,
 * i.e. the remaining space in the toolbar between the right-navigation
 * and left-navigation elements.
 *
 * @return {number} remaining available pixels in page toolbar or Zero
 *                  if remaining space is negative.
 */
function getAvailableViewMenuWidth() {
	const
		// Vector toolbar containing namespace, views, more menu etc.
		toolbar = document.querySelector( '.vector-page-toolbar-container' ),
		// Assumes all left-side menus are wrapped in a single nav element.
		// Need to get child width since this node is flex-grow: 1;
		leftToolbarItems = document.querySelector( '#left-navigation > nav' ),
		// Right side elements are flex-grow:0 so top-level width is sufficient.
		rightToolbarItems = document.getElementById( 'right-navigation' );

	// Views menu collapses into "more" menu at this resolution.
	// Move the link from views to actions menu in this situation.
	if ( window.innerWidth < 720 ) {
		return 0;
	}

	// If any of our assumption about the DOM are wrong, return 0
	// in order to place the link in a known menu instead.
	if ( !( toolbar && leftToolbarItems && rightToolbarItems ) ) {
		return 0;
	}

	// returning zero instead of negative number makes boolean conversion easier.
	return Math.max( 0,
		// An empty toolbar has no layout box, but its wrapper retains the page width.
		( toolbar.clientWidth || ( toolbar.parentElement && toolbar.parentElement.clientWidth ) || 0 ) -
			leftToolbarItems.clientWidth - rightToolbarItems.clientWidth
	);
}

/**
 * Account for actions hidden by site CSS or gadgets, not just empty HTML.
 * A closed dropdown inherits visibility:hidden, so inspect display only.
 * Never read the display of a parent hidden by the empty-menu CSS itself.
 * CSS handles the initial structural case even without JavaScript.
 *
 * @param {Window} win
 */
function initEmptyMenuItems( win ) {
	const doc = win.document;
	const roots = doc.querySelectorAll( '.vector-page-toolbar, .vector-page-tools, .vector-user-links' );
	if ( !roots.length ) {
		return;
	}

	const selector = '.vector-menu-content-list > li, .vector-menu-content > :not( .vector-menu-content-list ), .vector-menu-heading a[href]';
	const placeholders = Array.from( doc.querySelectorAll( '[data-vector-server-empty]' ) );
	let pending = false;
	const update = () => {
		pending = false;
		// PHP has already hidden structurally empty navigation. Only release
		// its initial inline display restriction when a real item is inserted.
		// Do this before measuring menus; their own display must not become
		// a stale hidden marker. Existing responsive CSS remains authoritative.
		placeholders.forEach( ( element ) => {
			if ( element.hasAttribute( 'data-vector-server-empty' ) &&
				Array.from( element.querySelectorAll( selector ) ).some( ( item ) =>
					!item.closest( '[data-vector-server-suppressed]' )
				)
			) {
				element.removeAttribute( 'data-vector-server-empty' );
				if ( element.style.display === 'none' ) {
					element.style.removeProperty( 'display' );
				}
			}
		} );
		const items = new Set();
		const menus = new Set();
		roots.forEach( ( root ) => {
			root.querySelectorAll( selector ).forEach( ( item ) => items.add( item ) );
			root.querySelectorAll( '.vector-menu' ).forEach( ( menu ) => menus.add( menu ) );
		} );
		items.forEach( ( item ) => {
			const action = item.querySelector( ':scope > a, :scope > button' );
			const hidden = win.getComputedStyle( item ).display === 'none' ||
				( action && win.getComputedStyle( action ).display === 'none' );
			item.toggleAttribute( 'data-vector-menu-item-hidden', !!hidden );
		} );
		// A site can hide an entire portlet rather than each of its links.
		// This marker only controls its parent, never the portlet's own display.
		menus.forEach( ( menu ) => {
			menu.toggleAttribute( 'data-vector-menu-hidden', win.getComputedStyle( menu ).display === 'none' );
		} );
	};
	const schedule = () => {
		if ( !pending ) {
			pending = true;
			win.requestAnimationFrame( update );
		}
	};
	// Watch only the navigation DOM, not the article. The marker is deliberately
	// excluded from the observed attributes, so updating it cannot loop.
	const observer = new win.MutationObserver( schedule );
	roots.forEach( ( root ) => observer.observe( root, {
		childList: true,
		subtree: true,
		attributes: true,
		attributeFilter: [ 'class', 'style', 'hidden' ]
	} ) );
	observer.observe( doc.documentElement, { attributes: true, attributeFilter: [ 'class' ] } );
	win.addEventListener( 'resize', schedule, { passive: true } );
	win.addEventListener( 'load', schedule, { once: true } );
	update();
}

const /** @type {Array<HTMLElement>} */handledLinks = [];

/**
 * Adds icon placeholder for gadgets to use.
 *
 * @typedef {Object} PortletLinkData
 * @property {string|null} id
 */
/**
 * @param {HTMLElement} item
 * @param {PortletLinkData} data
 */
function addPortletLinkHandler( item, data ) {
	const linkIsHandled = handledLinks.indexOf( item );
	let iconElement;

	if ( linkIsHandled >= 0 ) {
		return;
	} else {
		handledLinks.push( item );
	}

	// assign variables after early return.
	const link = item.querySelector( 'a' );
	const menuElement = /** @type {HTMLElement} */(
		item.closest( '.vector-menu' )
	);
	if ( !menuElement ) {
		return;
	}

	if ( data.id ) {
		iconElement = createIconElement( menuElement, link, data.id );
	}

	// The views menu has limited space so we need to decide whether there is space
	// to accommodate the new item and if not to redirect to the more dropdown.
	if ( menuElement.id === 'p-views' ) {
		const availableWidth = getAvailableViewMenuWidth();
		const moreDropdown = document.querySelector( '#p-cactions ul' );

		if ( moreDropdown && !availableWidth ) {
			moreDropdown.appendChild( item );
			// reveal if hidden
			mw.util.showPortlet( 'p-cactions' );
		}
	}

	if ( link && iconElement ) {
		link.prepend( iconElement );
	}
}

// Enhance previously added items.
Array.prototype.forEach.call(
	document.querySelectorAll( '.mw-list-item-js' ),
	( item ) => {
		addPortletLinkHandler( item, {
			id: item.getAttribute( 'id' )
		} );
	}
);

mw.hook( 'util.addPortletLink' ).add( addPortletLinkHandler );

module.exports = {
	dropdownMenus,
	addPortletLinkHandler: addPortletLinkHandler,
	initEmptyMenuItems: initEmptyMenuItems
};
