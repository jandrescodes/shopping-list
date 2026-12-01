@props(['as' => 'li', 'dashed' => false])
@php
    if (!in_array($as, ['li', 'div'], true)) {
        throw new InvalidArgumentException("Unknown empty-state tag [{$as}].");
    }
@endphp
<{{ $as }}
    {{ $attributes->class([
        'flex flex-col items-center gap-2 px-3 py-8 text-center text-sm text-gray-600 dark:text-gray-400',
        'rounded-lg border border-dashed border-gray-300 dark:border-gray-700' => $dashed,
    ]) }}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
        class="size-9 text-gray-400 dark:text-gray-500">
        <path stroke-linecap="round" stroke-linejoin="round"
            d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z" />
    </svg>
    {{ $slot }}
    </{{ $as }}>
