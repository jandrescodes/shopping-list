@props(['tone', 'action'])
@php
    $tones = [
        'sky' => [
            'box' => 'bg-sky-50 dark:bg-sky-950 dark:text-sky-200',
            'button' => 'text-sky-800 dark:text-sky-200',
        ],
        'blue' => [
            'box' => 'bg-blue-50 dark:bg-blue-950 dark:text-blue-200',
            'button' => 'text-blue-700 dark:text-blue-300',
        ],
    ];

    if (!isset($tones[$tone])) {
        throw new InvalidArgumentException("Unknown undo-notice tone [{$tone}].");
    }
@endphp
<div
    {{ $attributes->class(['mb-3 flex items-center justify-between gap-3 rounded-lg p-2 text-sm', $tones[$tone]['box']]) }}>
    {{ $slot }}
    <button type="button" x-on:click="{{ $action }}"
        class="relative shrink-0 font-semibold underline {{ $tones[$tone]['button'] }} before:absolute before:left-1/2 before:top-1/2 before:h-11 before:w-11 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[''] focus-visible:outline-2 focus-visible:outline-blue-500">
        Deshacer
    </button>
</div>
