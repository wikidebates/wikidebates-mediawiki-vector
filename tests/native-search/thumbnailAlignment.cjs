'use strict';

const assert = require( 'node:assert/strict' );
const fs = require( 'node:fs' );
const path = require( 'node:path' );
const { chromium } = require( 'playwright-core' );

const root = path.resolve( __dirname, '../..' );
const stylesheet = 'resources/skins.vector.search/thumbnailAlignment.css';
const manifest = JSON.parse( fs.readFileSync( path.join( root, 'skin.json' ), 'utf8' ) );
assert.ok( manifest.ResourceModules[ 'skins.vector.search' ].styles.includes( stylesheet ) );
const codex = path.resolve( process.env.WD_CODEX_STYLES );
const css = [ 'CdxMenuItem.css', 'CdxThumbnail.css', 'CdxTypeaheadSearch.css', 'CdxSearchResultTitle.css' ]
	.map( name => fs.readFileSync( path.join( codex, name ), 'utf8' ) ).join( '\n' );

function item( id, lines, description = true, placeholder = true, highlighted = true ) {
	const label = Array( lines ).fill( 'Search result title' ).join( '<br>' );
	return '<li id="' + id + '" class="cdx-menu-item cdx-menu-item--enabled' +
		( description ? ' cdx-menu-item--has-description' : '' ) + '">' +
		'<a class="cdx-menu-item__content" href="#fixture">' +
		'<span class="cdx-menu-item__thumbnail cdx-thumbnail"><span class="cdx-thumbnail__' +
		( placeholder ? 'placeholder' : 'image' ) + '"></span></span>' +
		'<span class="cdx-menu-item__text"><span class="' +
		( highlighted ? 'cdx-search-result-title' : 'cdx-menu-item__text__label' ) + '"><bdi>' +
		label + '</bdi></span>' +
		( description ? '<span class="cdx-menu-item__text__description">Argument</span>' : '' ) +
		'</span></a></li>';
}

async function geometry( page, id ) {
	return page.locator( '#' + id ).evaluate( row => {
		const content = row.querySelector( '.cdx-menu-item__content' );
		// Compact preceding items move this row in the document. Compare geometry
		// relative to its own content box, not absolute viewport positions.
		const originY = content.getBoundingClientRect().y;
		const rect = selector => {
			const { x, y, width, height } = row.querySelector( selector ).getBoundingClientRect();
			const relativeY = y - originY;
			return { x, y: relativeY, width, height, center: relativeY + height / 2 };
		};
		const typography = selector => {
			const element = row.querySelector( selector );
			if ( !element ) {
				return null;
			}
			const style = getComputedStyle( element );
			return {
				fontSize: parseFloat( style.fontSize ),
				lineHeight: parseFloat( style.lineHeight ),
				height: element.getBoundingClientRect().height
			};
		};
		return {
			align: getComputedStyle( content ).alignItems,
			title: typography( '.cdx-search-result-title' ),
			description: typography( '.cdx-menu-item__text__description' ),
			textFontSize: parseFloat( getComputedStyle( row.querySelector( '.cdx-menu-item__text' ) ).fontSize ),
			thumbnail: rect( '.cdx-menu-item__thumbnail' ),
			text: rect( '.cdx-menu-item__text' ),
			content: rect( '.cdx-menu-item__content' )
		};
	} );
}

(async () => {
	const browser = await chromium.launch( { headless: true, args: [ '--no-sandbox' ] } );
	try {
		const page = await browser.newPage();
		for ( const scheme of [ 'light', 'dark' ] ) {
			await page.emulateMedia( { colorScheme: scheme } );
			await page.setContent( '<style>' + css + '</style>' +
				'<style>html { font: 16px sans-serif; color-scheme: ' + scheme +
				'; } ul { margin: 0; padding: 0; width: 400px; }</style>' +
				'<div class="vector-typeahead-search cdx-typeahead-search"><ul>' +
				item( 'one', 1 ) + item( 'two', 2 ) + item( 'three', 3, true, false ) +
				item( 'plain', 1, false, true, false ) + item( 'titleOnly', 3, false ) + '</ul></div>' +
				'<div class="cdx-typeahead-search"><ul>' + item( 'outside', 3 ) +
				'</ul></div>' );
			const ids = [ 'one', 'two', 'three', 'plain', 'titleOnly', 'outside' ];
			const before = {};
			for ( const id of ids ) {
				before[ id ] = await geometry( page, id );
			}
			assert.equal( before.two.align, 'flex-start', 'Reproduce Codex description alignment' );
			assert.ok( Math.abs( before.two.thumbnail.center - before.two.text.center ) > 4,
				'Reproduce the visible multiline offset' );
			await page.addStyleTag( { path: path.join( root, stylesheet ) } );
			for ( const id of ids ) {
				const after = await geometry( page, id );
				if ( id === 'outside' || id === 'plain' ) {
					assert.deepEqual( after, before[ id ], 'Unrelated results unchanged: ' + id );
					continue;
				}
				assert.equal( after.align, 'center', id );
				assert.ok( Math.abs( after.thumbnail.center - after.text.center ) <= 1, id );
				for ( const property of [ 'x', 'width', 'height' ] ) {
					assert.equal( after.thumbnail[ property ], before[ id ].thumbnail[ property ], id );
				}
				assert.equal( after.text.x, before[ id ].text.x, id );
				assert.equal( after.title.fontSize, before[ id ].title.fontSize, 'Title font size unchanged: ' + id );
				assert.ok( Math.abs( after.title.lineHeight / after.title.fontSize - 1.15 ) < 0.001,
					'Title line height 1.15: ' + id );
				assert.ok( after.title.height < before[ id ].title.height, 'Title is more compact: ' + id );
				if ( after.description ) {
					assert.ok( Math.abs( after.description.fontSize / after.textFontSize - 0.75 ) < 0.001,
						'Description at 75%: ' + id );
				} else {
					assert.equal( id, 'titleOnly' );
				}
				assert.ok( after.content.height <= before[ id ].content.height + 1,
					'Row does not grow: ' + id );
				if ( id === 'two' || id === 'three' || id === 'titleOnly' ) {
					assert.ok( after.content.height < before[ id ].content.height, 'Multiline row is more compact: ' + id );
				}
				console.log( 'PASS', scheme, id, 'center difference:', after.thumbnail.center - after.text.center,
					'title line-height:', after.title.lineHeight / after.title.fontSize,
					'description scale:', after.description ? after.description.fontSize / after.textFontSize : 'none',
					'row height:', before[ id ].content.height, '->', after.content.height );
			}
		}
	} finally {
		await browser.close();
	}
})().catch( error => {
	console.error( error );
	process.exitCode = 1;
} );
