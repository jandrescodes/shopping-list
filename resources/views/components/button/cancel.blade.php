@props(['tone' => 'muted'])
@php
    $tones = [
        'muted' =>
            'min-h-11 shrink-0 rounded-lg px-3 text-sm text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400',
        'plain' => 'min-h-11 rounded-lg px-3 text-gray-600 dark:text-gray-300',
    ];

    if (!isset($tones[$tone])) {
        throw new InvalidArgumentException("Unknown button.cancel tone [{$tone}].");
    }
@endphp
<button type="button" {{ $attributes->class([$tones[$tone]]) }}>{{ $slot }}</button>
