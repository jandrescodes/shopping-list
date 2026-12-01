@props(['tone'])
@php
    $tones = [
        'red' => 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200',
        'amber' => 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
        'green' => 'bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200',
        'gray' => 'bg-gray-100 dark:bg-gray-800 dark:text-gray-200',
        'teal' => 'bg-teal-50 text-teal-900 dark:bg-teal-950 dark:text-teal-200',
    ];

    if (!isset($tones[$tone])) {
        throw new InvalidArgumentException("Unknown notice tone [{$tone}].");
    }
@endphp
<p {{ $attributes->class(['mb-3 rounded-lg p-2 text-sm', $tones[$tone]]) }}>{{ $slot }}</p>
