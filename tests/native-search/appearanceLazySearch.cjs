'use strict';

const assert = require( 'node:assert/strict' );
const fs = require( 'node:fs' );
const path = require( 'node:path' );
const { chromium } = require( 'playwright-core' );

const origin = 'http://127.0.0.1:8767';
const lab = process.env.WD_NATIVE_SEARCH_LAB;
assert.ok( lab && path.basename( lab ).startsWith( 'wd-native-search-http.' ) &&
	fs.readFileSync( path.join( lab, '.disposable' ), 'utf8' ) === 'native-search-http' );
assert.equal( process.env.WD_NATIVE_SEARCH_SKIN, 'vector-2022' );

(async () => {
	const browser = await chromium.launch( { headless: true, args: [ '--no-sandbox' ] } );
	try {
		// Assert the first HTTP render, with neither JavaScript nor CSS able to
		// rescue a visible empty toolbar. The hooks run in PHP in the lab.
		const noScript = await browser.newContext( {
			javaScriptEnabled: false,
			viewport: { width: 1600, height: 900 }
		} );
		await noScript.route( '**/*', route =>
			route.request().resourceType() === 'document' &&
			new URL( route.request().url() ).origin === origin ? route.continue() : route.abort()
		);
		const firstPage = await noScript.newPage();
		const fixtureUrl = origin + '/index.php?title=Special:RecentChanges&useskin=vector-2022&wd-toolbar-fixture=';
		const firstToolbar = firstPage.locator( '.vector-page-toolbar-container' );
		assert.equal( ( await firstPage.goto( fixtureUrl + 'empty' ) ).status(), 200 );
		assert.equal( await firstToolbar.getAttribute( 'data-vector-server-empty' ), '' );
		assert.equal( await firstToolbar.evaluate( node => getComputedStyle( node ).display ), 'none' );
		assert.equal( await firstPage.locator( '#vector-page-tools-dropdown' ).isVisible(), false );
		assert.equal( await firstPage.locator( '#p-tb' ).count(), 1, 'Keep the portlet API target' );
		assert.equal( await firstPage.locator( '#p-tb' ).getAttribute( 'data-vector-server-empty' ), '' );
		assert.equal( await firstPage.locator( '.vector-page-tools-landmark[data-vector-server-empty]' ).count(), 2 );
		for ( const [ mode, id ] of [
			[ 'tool', '#t-wd-server-fixture' ],
			[ 'tab', '#ca-wd-server-fixture' ],
			[ 'portal', '#t-wd-portal-fixture' ]
		] ) {
			assert.equal( ( await firstPage.goto( fixtureUrl + mode ) ).status(), 200 );
			assert.equal( await firstToolbar.getAttribute( 'data-vector-server-empty' ), null, mode + ' has useful content' );
			assert.equal( await firstPage.locator( id ).count(), 1, mode + ' survives the server decision' );
			if ( mode !== 'tab' ) {
				assert.equal( await firstPage.locator( '#p-tb' ).getAttribute( 'data-vector-server-empty' ), null );
			}
		}
		// Reproduce production: populated #p-tb is intentionally hidden by
		// site CSS. The correct decision must be in the first HTML response.
		for ( const mode of [ 'policy-native', 'policy-tool', 'policy-portal' ] ) {
			assert.equal( ( await firstPage.goto( fixtureUrl + mode ) ).status(), 200 );
			assert.equal( await firstToolbar.getAttribute( 'data-vector-server-empty' ), '' );
			assert.equal( await firstToolbar.isVisible(), false );
			assert.equal( await firstPage.locator( '#p-tb' ).getAttribute( 'data-vector-server-suppressed' ), '' );
			assert.equal( await firstPage.locator( '#p-tb' ).isVisible(), false );
		}
		assert.equal( ( await firstPage.goto( fixtureUrl + 'policy-action' ) ).status(), 200 );
		assert.equal( await firstToolbar.getAttribute( 'data-vector-server-empty' ), null );
		assert.equal( await firstPage.locator( '#ca-wd-visible-action' ).count(), 1 );
		assert.equal( await firstPage.locator( '#p-tb' ).isVisible(), false );
		assert.equal( ( await firstPage.goto( fixtureUrl + 'policy-ve' ) ).status(), 200 );
		assert.equal( await firstToolbar.isVisible(), false );
		assert.equal( await firstPage.locator( '#ca-ve-edit, #ca-more-ve-edit' ).count(), 0 );

		const policyPage = ( title, mode ) => origin + '/index.php?title=' +
			encodeURIComponent( title ) + '&useskin=vector-2022&wd-toolbar-fixture=policy-' + mode;
		await firstPage.goto( policyPage( 'Project:Toolbar_fixture', 've' ) );
		assert.equal( await firstPage.locator( '#ca-ve-edit' ).count(), 1, 'Project namespace keeps visual edit' );
		assert.equal( await firstToolbar.getAttribute( 'data-vector-server-empty' ), null );
		for ( const title of [ 'Project:Bistro', 'Project:Village_pump' ] ) {
			await firstPage.goto( policyPage( title, 'talk' ) );
			assert.equal( await firstPage.locator( '#ca-talk' ).count(), 0 );
			assert.equal( await firstToolbar.isVisible(), false );
		}
		await firstPage.goto( policyPage( 'Project:Toolbar_fixture', 'talk' ) );
		assert.equal( await firstPage.locator( '#ca-talk' ).count(), 1, 'Ordinary project talk remains' );
		assert.equal( await firstToolbar.getAttribute( 'data-vector-server-empty' ), null );
		for ( const [ title, count ] of [ [ 'Special:RunQuery', 1 ], [ 'Special:FormEdit', 2 ] ] ) {
			assert.equal( ( await firstPage.goto( policyPage( title, 'action' ) ) ).status(), 200 );
			assert.equal( await firstToolbar.isVisible(), false );
			assert.equal( await firstPage.locator( '.vector-page-tools-landmark[data-vector-server-suppressed]' ).count(), count );
		}
		await noScript.close();
		console.log( 'PASS', process.env.WD_NATIVE_SEARCH_LANGUAGE, 'Wikidebates toolbar policy before CSS and JavaScript' );
		console.log( 'PASS', process.env.WD_NATIVE_SEARCH_LANGUAGE, 'server-rendered empty toolbar, no CSS or JavaScript; tool, tab and portal preserved' );
		const context = await browser.newContext( { viewport: { width: 1600, height: 900 } } );
		await context.route( '**/*', route => {
			const url = new URL( route.request().url() );
			return /^https?:$/.test( url.protocol ) && url.origin !== origin ? route.abort() : route.continue();
		} );
		const page = await context.newPage();
		const errors = [];
		page.on( 'pageerror', error => errors.push( error.message ) );
		const response = await page.goto( origin + '/index.php?title=Zebralab_home&useskin=vector-2022' );
		assert.equal( response.status(), 200 );
		const large = page.locator( '#skin-client-pref-vector-feature-custom-font-size-value-2' );
		const label = page.locator( 'label[for="skin-client-pref-vector-feature-custom-font-size-value-2"]' );
		await label.waitFor( { state: 'visible' } );
		const state = () => page.evaluate( () => ( {
			appearance: mw.loader.getState( 'skins.vector.clientPreferences' ),
			styles: mw.loader.getState( 'skins.vector.search.codex.styles' ),
			scripts: mw.loader.getState( 'skins.vector.search.codex.scripts' ),
			search: mw.loader.getState( 'skins.vector.search' ),
			vue: mw.loader.getState( 'vue' )
		} ) );
		const before = await state();
		assert.equal( before.appearance, 'ready' );
		assert.equal( before.styles, 'ready' );
		assert.equal( before.scripts, 'registered' );
		assert.equal( before.search, 'registered' );
		assert.equal( before.vue, 'registered' );
		assert.ok( await large.isEnabled() );
		assert.ok( await label.evaluate( element => {
			const icon = element.parentElement.querySelector( '.cdx-radio__icon' );
			return icon && icon.getBoundingClientRect().width > 0;
		} ), 'native appearance controls keep their Codex styles' );
		await label.click();
		await page.waitForFunction( () => document.documentElement.classList.contains( 'vector-feature-custom-font-size-clientpref-2' ) );
		assert.ok( await large.isChecked() );
		assert.deepEqual( await state(), before, 'appearance does not initialize search' );
		await page.reload();
		await label.waitFor( { state: 'visible' } );
		assert.ok( await large.isChecked(), 'anonymous appearance setting survives reload' );
		assert.deepEqual( await state(), before );
		const raw = page.locator( '.vector-search-box input[name="search"]:visible' ).first();
		await raw.focus();
		await page.waitForFunction( () => mw.loader.getState( 'skins.vector.search' ) === 'ready' );
		const search = page.locator( '.vector-typeahead-search input[name="search"]:visible' ).first();
		await search.waitFor( { state: 'visible' } );
		const after = await state();
		assert.equal( after.scripts, 'ready' );
		assert.equal( after.vue, 'ready' );
		assert.equal( after.search, 'ready' );
		// Exercise the actual ResourceLoader CSS and the native portlet API.
		await page.evaluate( async () => {
			await mw.loader.using( 'mediawiki.util' );
			const tools = document.getElementById( 'vector-page-tools' );
			const html = document.documentElement;
			// Synchronize the fixture with the native resize handler's saved preference.
			tools.querySelector( '.vector-pinnable-header' ).dataset.savedPinnedState = 'false';
			html.classList.remove( 'vector-feature-page-tools-pinned-enabled' );
			html.classList.add( 'vector-feature-page-tools-pinned-disabled' );
			document.getElementById( 'vector-page-tools-unpinned-container' ).appendChild( tools );
			for ( const menu of tools.querySelectorAll( '.vector-menu' ) ) {
				menu.classList.add( 'emptyPortlet' );
				menu.classList.remove( 'vector-has-collapsible-items' );
				menu.querySelector( 'ul' ).replaceChildren();
			}
		} );
		const toolsLandmark = page.locator( '.vector-page-tools-landmark:has( #vector-page-tools )' );
		assert.equal( await toolsLandmark.count(), 1 );
		assert.equal( await toolsLandmark.isVisible(), false, 'Empty tools landmark is hidden' );
		// Reproduce a stale/missing emptyPortlet flag as well as an empty row.
		await page.evaluate( () => {
			for ( const menu of document.querySelectorAll( '.vector-page-toolbar .vector-menu' ) ) {
				menu.classList.remove( 'emptyPortlet', 'vector-has-collapsible-items' );
				menu.querySelector( 'ul' ).replaceChildren();
			}
		} );
		const toolbar = page.locator( '.vector-page-toolbar-container' );
		assert.equal( await toolsLandmark.isVisible(), false, 'Empty tools hidden even without emptyPortlet' );
		assert.equal( await toolbar.isVisible(), false, 'No empty toolbar row or bottom shadow' );
		assert.equal( await page.locator( '.vector-page-titlebar' ).evaluate( ( title ) =>
			getComputedStyle( title, '::after' ).height ), '1px', 'Title retains its own separator' );
		for ( const theme of [ 'day', 'night' ] ) {
			await page.evaluate( theme => {
				const root = document.documentElement;
				root.classList.remove( 'skin-theme-clientpref-day', 'skin-theme-clientpref-night', 'skin-theme-clientpref-os' );
				root.classList.add( 'skin-theme-clientpref-' + theme );
			}, theme );
			assert.equal( await toolbar.isVisible(), false, 'Toolbar stays collapsed in ' + theme );
			assert.equal( await page.locator( '.vector-page-titlebar' ).evaluate( ( title ) =>
				getComputedStyle( title, '::after' ).height ), '1px' );
		}

		await page.evaluate( () => mw.util.addPortletLink( 'p-tb', '#fixture', 'Fixture', 't-wd-test' ) );
		await toolsLandmark.waitFor( { state: 'visible' } );
		assert.equal( await toolsLandmark.isVisible(), true, 'A gadget can still populate and reveal the existing menu' );
		assert.equal( await page.locator( '#t-wd-test' ).count(), 1 );
		assert.equal( await toolbar.isVisible(), true, 'A real action restores the toolbar' );
		await page.evaluate( () => {
			document.getElementById( 't-wd-test' ).style.display = 'none';
		} );
		await toolsLandmark.waitFor( { state: 'hidden' } );
		assert.equal( await toolbar.isVisible(), false, 'An action hidden by CSS does not leave a toolbar' );
		await page.evaluate( () => {
			document.getElementById( 't-wd-test' ).style.display = '';
		} );
		await toolsLandmark.waitFor( { state: 'visible' } );
		assert.equal( await toolbar.isVisible(), true );
		// On desktop overflow-only actions cannot keep the tools button alive.
		await page.evaluate( () => {
			const item = document.getElementById( 't-wd-test' );
			const actions = document.getElementById( 'p-cactions' );
			document.getElementById( 'p-tb' ).classList.add( 'emptyPortlet' );
			actions.classList.add( 'emptyPortlet', 'vector-has-collapsible-items' );
			item.classList.add( 'vector-more-collapsible-item' );
			actions.querySelector( 'ul' ).appendChild( item );
		} );
		assert.equal( await toolsLandmark.isVisible(), false, 'Desktop hides overflow-only tools' );
		// Codex's tablet breakpoint is 640px, not 720px. Test both sides.
		await page.setViewportSize( { width: 650, height: 900 } );
		assert.equal( await toolsLandmark.isVisible(), false, 'Tablet still hides desktop overflow duplicates' );
		await page.setViewportSize( { width: 600, height: 900 } );
		await toolsLandmark.waitFor( { state: 'visible' } );
		assert.equal( await toolbar.isVisible(), true, 'Narrow viewport keeps overflow action reachable' );
		await page.locator( '#vector-page-tools-dropdown-checkbox' ).check();
		await page.locator( '#t-wd-test a' ).waitFor( { state: 'visible' } );
		await page.locator( '#vector-page-tools-dropdown-checkbox' ).uncheck();
		await page.setViewportSize( { width: 1600, height: 900 } );
		await toolsLandmark.waitFor( { state: 'hidden' } );
		await page.evaluate( () => {
			document.getElementById( 'p-cactions' ).classList.remove( 'vector-has-collapsible-items' );
		} );
		await page.evaluate( () => {
			document.getElementById( 't-wd-test' ).remove();
			document.getElementById( 'p-tb' ).classList.add( 'emptyPortlet' );
			const html = document.documentElement;
			html.classList.remove( 'vector-feature-page-tools-pinned-disabled' );
			html.classList.add( 'vector-feature-page-tools-pinned-enabled' );
			document.getElementById( 'vector-page-tools-pinned-container' ).appendChild( document.getElementById( 'vector-page-tools' ) );
		} );
		assert.equal( await toolsLandmark.isVisible(), false, 'An empty pinned tools menu is hidden too' );
		await page.evaluate( () => mw.util.addPortletLink( 'p-tb', '#fixture', 'Fixture', 't-wd-test' ) );
		await toolsLandmark.waitFor( { state: 'visible' } );
		assert.equal( await toolsLandmark.isVisible(), true, 'A populated pinned menu remains visible' );
		await page.evaluate( () => {
			document.getElementById( 'p-tb' ).style.display = 'none';
		} );
		await toolsLandmark.waitFor( { state: 'hidden' } );
		await page.evaluate( () => {
			document.getElementById( 'p-tb' ).style.display = '';
		} );
		await toolsLandmark.waitFor( { state: 'visible' } );
		// Repeat on an initially empty server response with real ResourceLoader.
		await page.setViewportSize( { width: 600, height: 900 } );
		assert.equal( ( await page.goto( fixtureUrl + 'empty' ) ).status(), 200 );
		await page.evaluate( () => mw.loader.using( [ 'mediawiki.util', 'skins.vector.js' ] ) );
		const initialRow = page.locator( '.vector-page-toolbar-container' );
		assert.equal( await initialRow.isVisible(), false );
		assert.equal( await initialRow.getAttribute( 'data-vector-server-empty' ), '' );
		await page.evaluate( () => mw.util.addPortletLink( 'p-tb', '#fixture', 'Dynamic fixture', 't-wd-server-dynamic' ) );
		await initialRow.waitFor( { state: 'visible' } );
		assert.equal( await initialRow.getAttribute( 'data-vector-server-empty' ), null );
		await page.locator( '#vector-page-tools-dropdown-checkbox' ).check();
		await page.locator( '#t-wd-server-dynamic a' ).waitFor( { state: 'visible' } );
		await page.locator( '#vector-page-tools-dropdown-checkbox' ).uncheck();
		await page.evaluate( () => document.getElementById( 't-wd-server-dynamic' ).remove() );
		await initialRow.waitFor( { state: 'hidden' } );
		// Adding a gadget link to the deliberately suppressed toolbox cannot
		// reopen a toolbar. A real permitted actions link still can.
		assert.equal( ( await page.goto( fixtureUrl + 'policy-tool' ) ).status(), 200 );
		await page.evaluate( () => mw.loader.using( [ 'mediawiki.util', 'skins.vector.js' ] ) );
		await page.evaluate( () => mw.util.addPortletLink( 'p-tb', '#fixture', 'Hidden gadget', 't-wd-hidden-dynamic' ) );
		assert.equal( await initialRow.isVisible(), false );
		assert.equal( await initialRow.getAttribute( 'data-vector-server-empty' ), '' );
		assert.equal( await page.locator( '#p-tb' ).isVisible(), false );
		await page.evaluate( () => mw.util.addPortletLink( 'p-cactions', '#fixture', 'Visible gadget', 'ca-wd-visible-dynamic' ) );
		await initialRow.waitFor( { state: 'visible' } );
		assert.equal( await initialRow.getAttribute( 'data-vector-server-empty' ), null );
		await page.evaluate( () => document.getElementById( 'ca-wd-visible-dynamic' ).remove() );
		await initialRow.waitFor( { state: 'hidden' } );
		assert.deepEqual( errors, [] );
		console.log( 'PASS', process.env.WD_NATIVE_SEARCH_LANGUAGE, 'native appearance without Vue; first keyboard focus loads search', before, after );
	} finally {
		await browser.close();
	}
})().catch( error => {
	console.error( error );
	process.exitCode = 1;
} );
