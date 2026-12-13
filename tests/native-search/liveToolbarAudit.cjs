'use strict';

// Temporary, anonymous read-only production observation; no login, writes,
// purge, or cache-bypassing URL. Only log navigation IDs and visibility.
const { chromium } = require( 'playwright-core' );

(async () => {
	const browser = await chromium.launch( { headless: true, args: [ '--no-sandbox' ] } );
	try {
		for ( const lang of [ 'fr', 'en' ] ) {
			const origin = 'https://' + lang + '.wikidebates.org';
			const context = await browser.newContext( {
				javaScriptEnabled: false,
				viewport: { width: 1600, height: 900 }
			} );
			try {
				await context.route( '**/*', route => {
					const request = route.request();
					return request.method() === 'GET' &&
						new URL( request.url() ).origin === origin &&
						[ 'document', 'stylesheet' ].includes( request.resourceType() ) ?
						route.continue() : route.abort();
				} );
				const page = await context.newPage();
				const response = await page.goto( origin + '/w/index.php?title=Special:RecentChanges&useskin=vector-2022', {
					waitUntil: 'load',
					timeout: 20000
				} );
				const report = await page.evaluate( () => {
					const selector = '.vector-page-toolbar-container, .vector-page-tools-landmark, .vector-page-tools .vector-menu, .vector-page-toolbar .vector-menu, .vector-page-tools .vector-menu-content-list > li, .vector-page-toolbar .vector-menu-content-list > li';
					return Array.from( document.querySelectorAll( selector ) ).slice( 0, 100 ).map( node => ( {
						id: node.id,
						classes: node.className,
						display: getComputedStyle( node ).display,
						linkDisplay: node.querySelector( ':scope > a' ) ?
							getComputedStyle( node.querySelector( ':scope > a' ) ).display : null,
						hidden: node.hidden,
						height: node.getBoundingClientRect().height
					} ) );
				} );
				console.log( 'LIVE_TOOLBAR_READONLY', lang, response.status(), JSON.stringify( report ) );
				for ( const name of [ 'Common.css', 'Vector.css', 'Vector-2022.css' ] ) {
					try {
						const css = await context.request.get( origin + '/w/index.php?title=MediaWiki:' + name + '&action=raw', {
							timeout: 10000,
							maxRedirects: 0
						} );
						if ( css.ok() ) {
							// Only log compact rules concerning the page toolbar/portlets.
							const body = ( await css.text() ).slice( 0, 200000 );
							const rules = body.match( /[^{}]+\{[^{}]*\}/g ) || [];
							const relevant = rules.filter( rule =>
								/(?:#(?:p-tb|p-cactions|p-views|p-associated-pages|t-[\w-]+|ca-[\w-]+)|vector-page-tools|vector-page-toolbar|vector-menu)/.test( rule ) &&
								/(?:display\s*:|visibility\s*:)/.test( rule )
							).map( rule => rule.trim().slice( 0, 600 ) ).slice( 0, 40 );
							console.log( 'LIVE_TOOLBAR_CSS', lang, name, JSON.stringify( relevant ) );
						} else {
							console.log( 'LIVE_TOOLBAR_CSS_UNAVAILABLE', lang, name, css.status() );
						}
					} catch ( error ) {
						console.log( 'LIVE_TOOLBAR_CSS_UNAVAILABLE', lang, name, String( error.message ).split( '\n' )[0] );
					}
				}
			} catch ( error ) {
				console.log( 'LIVE_TOOLBAR_UNAVAILABLE', lang, String( error.message ).split( '\n' )[0] );
			} finally {
				await context.close();
			}
		}
	} finally {
		await browser.close();
	}
})().catch( error => {
	console.error( error );
	process.exitCode = 1;
} );
