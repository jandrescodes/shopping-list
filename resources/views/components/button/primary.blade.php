@props(['size' => 'regular', 'type' => 'submit'])
@php
    $sizes = [
        'compact' => 'shrink-0 rounded-lg bg-blue-600 min-h-11 px-3 text-sm font-semibold text-white',
        'regular' => 'shrink-0 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white',
    ];

    if (!isset($sizes[$size])) {
        throw new InvalidArgumentException("Unknown button.primary size [{$size}].");
    }
@endphp
<button type="{{ $type }}" {{ $attributes->class([$sizes[$size]]) }}>{{ $slot }}</button>
