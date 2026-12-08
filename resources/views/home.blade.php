@extends('layout')

@section('title', 'Mis listas de compras')

@section('content')
    <header class="mb-6">
        <h1 class="text-2xl font-bold tracking-tight md:text-3xl">Listas de compras</h1>
        <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Crea una lista y comparte su enlace con tu familia. Sin cuentas ni contraseñas.
        </p>
    </header>

    <section x-data="homeCreate()" class="mb-8">
        <h2 class="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Nueva lista
        </h2>
        <form x-on:submit.prevent="create" novalidate class="flex gap-2">
            <label for="list-name" class="sr-only">Nombre de la lista</label>
            <x-text-input id="list-name" name="name" x-model="name" x-on:input="error = ''" maxlength="60" required autocomplete="off"
                placeholder="Feria del sábado" class="min-w-0 flex-1" />
            <x-button.primary x-bind:disabled="busy" class="disabled:opacity-50">
                Crear
            </x-button.primary>
        </form>
        <p x-show="error" x-text="error" class="mt-2 text-sm text-red-600 dark:text-red-400" style="display:none"></p>
    </section>

    <section x-data="myLists()" x-init="load()">
        <h2 class="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Mis listas
        </h2>

        <x-empty-state as="div" dashed x-show="entries.length === 0" style="display:none">
            Todavía no has abierto ninguna lista en este dispositivo.
        </x-empty-state>

        <ul x-show="entries.length > 0"
            class="divide-y divide-gray-200 rounded-lg border border-gray-200 dark:divide-gray-700 dark:border-gray-700"
            style="display:none">
            <template x-for="entry in entries" x-bind:key="entry.slug">
                <li class="flex items-center justify-between gap-2 px-3 py-3">
                    <a x-bind:href="'/l/' + entry.slug"
                        class="min-w-0 flex-1 truncate font-medium text-blue-700 dark:text-blue-400"
                        x-text="entry.name"></a>
                    <button type="button" x-on:click="remove(entry.slug)"
                        class="relative shrink-0 text-sm text-gray-500 dark:text-gray-400 before:absolute before:left-1/2 before:top-1/2 before:h-11 before:w-11 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[''] hover:text-red-600 dark:hover:text-red-400 focus-visible:outline-2 focus-visible:outline-blue-500"
                        aria-label="Quitar de mis listas">
                        Quitar
                    </button>
                </li>
            </template>
        </ul>
    </section>
@endsection

@section('scripts')
    @vite(['resources/js/home.js'])
@endsection
