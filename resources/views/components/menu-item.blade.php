@props(['variant' => 'default', 'between' => false])
@php
    $variants = [
        'default' => 'text-gray-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-gray-700',
        'danger' => 'text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-gray-700',
    ];

    if (!isset($variants[$variant])) {
        throw new InvalidArgumentException("Unknown menu-item variant [{$variant}].");
    }
@endphp
<button type="button"
    {{ $attributes->class([
        'flex min-h-11 w-full items-center px-4 text-left text-sm focus-visible:outline-2 focus-visible:outline-blue-500',
        'justify-between gap-2' => $between,
        $variants[$variant],
    ]) }}>{{ $slot }}</button>
