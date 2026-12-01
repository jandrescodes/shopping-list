<?php

use Illuminate\Support\Facades\Blade;
use Illuminate\View\ViewException;

it('fails to render a notice with an unknown tone', function () {
    expect(fn () => Blade::render('<x-notice tone="inexistente">Hola</x-notice>'))
        ->toThrow(ViewException::class, 'Unknown notice tone [inexistente]');
});

it('keeps the notice tag, background and id', function () {
    $html = Blade::render('<x-notice tone="teal" id="export-notice" role="status">Hola</x-notice>');

    expect($html)->toContain('<p ')
        ->toContain('id="export-notice"')
        ->toContain('bg-teal-50')
        ->toContain('mb-3 rounded-lg p-2 text-sm');
});

it('fails to render an undo notice with an unknown tone', function () {
    expect(fn () => Blade::render('<x-undo-notice tone="inexistente" action="undo()"><span>x</span></x-undo-notice>'))
        ->toThrow(ViewException::class, 'Unknown undo-notice tone [inexistente]');
});

it('keeps the undo notice tag, background, id and action', function () {
    $sky = Blade::render('<x-undo-notice tone="sky" action="undoReset()" id="reset-undo"><span>x</span></x-undo-notice>');
    $blue = Blade::render('<x-undo-notice tone="blue" action="undoRemove()"><span>x</span></x-undo-notice>');

    expect($sky)->toContain('<div')->toContain('id="reset-undo"')->toContain('bg-sky-50')->toContain('x-on:click="undoReset()"')
        ->and($blue)->toContain('<div')->toContain('bg-blue-50')->toContain('x-on:click="undoRemove()"');
});

it('fails to render a menu item with an unknown variant', function () {
    expect(fn () => Blade::render('<x-menu-item variant="inexistente">Hola</x-menu-item>'))
        ->toThrow(ViewException::class, 'Unknown menu-item variant [inexistente]');
});

it('passes Alpine expressions through a menu item untouched', function () {
    $html = Blade::render(<<<'BLADE'
        <x-menu-item between x-on:click="a = false; $nextTick(() => $refs.x.focus())" ::aria-label="'Moneda (' + currency + ')'">
            <span>Moneda</span><span id="currency-chip">BOB</span>
        </x-menu-item>
        BLADE);

    expect($html)->toContain('<button type="button"')
        ->toContain('x-on:click="a = false; $nextTick(() => $refs.x.focus())"')
        ->toContain(':aria-label="\'Moneda (\' + currency + \')\'"')
        ->toContain('justify-between gap-2')
        ->toContain('<span>Moneda</span><span id="currency-chip">BOB</span></button>');
});

it('fails to render a primary button with an unknown size', function () {
    expect(fn () => Blade::render('<x-button.primary size="inexistente">Hola</x-button.primary>'))
        ->toThrow(ViewException::class, 'Unknown button.primary size [inexistente]');
});

it('renders a primary button as submit by default and merges extra classes', function () {
    $html = Blade::render('<x-button.primary size="compact" class="disabled:opacity-50">Ok</x-button.primary>');

    expect($html)->toContain('<button type="submit"')
        ->toContain('min-h-11 px-3')
        ->toContain('disabled:opacity-50');
});

it('fails to render a cancel button with an unknown tone', function () {
    expect(fn () => Blade::render('<x-button.cancel tone="inexistente">Hola</x-button.cancel>'))
        ->toThrow(ViewException::class, 'Unknown button.cancel tone [inexistente]');
});

it('renders a cancel button as a plain button keeping x-ref', function () {
    $html = Blade::render('<x-button.cancel tone="plain" x-ref="cancelDelete">Cancelar</x-button.cancel>');

    expect($html)->toContain('<button type="button"')
        ->toContain('x-ref="cancelDelete"')
        ->toContain('text-gray-600');
});

it('renders a text input as text with the shared styles and untouched Alpine attributes', function () {
    $html = Blade::render('<x-text-input id="new-item" role="combobox" ::aria-expanded="open" ::placeholder="\'a\' + b" class="w-full" />');

    expect($html)->toContain('<input type="text"')
        ->toContain('id="new-item"')
        ->toContain('role="combobox"')
        ->toContain(':aria-expanded="open"')
        ->toContain('w-full');
});
