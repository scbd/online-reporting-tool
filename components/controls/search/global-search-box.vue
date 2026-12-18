<template>
    <div ref="rootRef" class="global-search-box position-relative" :class="{ compact }">
        <form class="d-flex gap-2" role="search" @submit.prevent="onSubmit">
            <div class="flex-grow-1 position-relative">
                <span v-if="compact" class="search-icon" aria-hidden="true">
                    <font-awesome-icon icon="fa-solid fa-magnifying-glass" />
                </span>
                <input ref="inputRef" type="search" class="form-control" :class="{ 'form-control-sm search-input': compact }" autocomplete="off"
                    role="combobox" aria-autocomplete="list" :aria-controls="`${uid}-suggestions`"
                    :aria-expanded="isOpen" :aria-activedescendant="activeIndex >= 0 ? `${uid}-item-${activeIndex}` : undefined"
                    :aria-label="t('searchLabel')" :placeholder="t('placeholder')" :value="modelValue"
                    @input="onInput" @search="onNativeSearch" @keydown="onKeydown" @blur="close">
                <button v-if="compact" type="submit" class="search-go" :aria-label="t('search')" :title="t('search')">
                    <font-awesome-icon icon="fa-solid fa-arrow-right" />
                </button>
                <ul v-if="isOpen" :id="`${uid}-suggestions`" class="list-group position-absolute shadow-sm suggestions"
                    :class="{ 'w-100': !compact, 'align-right': alignRight }"
                    role="listbox">
                    <li v-for="(item, index) in items" :id="`${uid}-item-${index}`" :key="index" role="option"
                        class="list-group-item list-group-item-action suggestion"
                        :class="{ active: index === activeIndex }" :aria-selected="index === activeIndex"
                        @mousedown.prevent="select(item)" @mousemove="activeIndex = index">
                        <template v-if="item.type === 'term'">
                            <font-awesome-icon icon="fa-solid fa-magnifying-glass" class="me-2" />{{ item.text }}
                        </template>
                        <template v-else>
                            <div class="suggestion-title">{{ item.doc.recTitle }}</div>
                            <small class="suggestion-meta">
                                {{ schemaLabel(item.doc) }}
                                <span v-if="item.doc.government_EN_s"> | {{ item.doc.government_EN_s }}</span>
                                <span class="badge ms-1" :class="isExternal(item.doc) ? 'bg-info' : 'bg-primary'">{{ t(isExternal(item.doc) ? 'aichiBadge' : 'kmgbfBadge') }}</span>
                            </small>
                        </template>
                    </li>
                </ul>
            </div>
            <button v-if="!compact" type="submit" class="btn btn-primary">{{ t('search') }}</button>
        </form>
    </div>
</template>
<i18n src="@/i18n/dist/components/controls/search/global-search-box.json"></i18n>
<script setup lang="ts">
//@ts-nocheck

import { debounce } from 'lodash';
import { useRealmConfStore } from '@/stores/realmConf';
import { suggestGlobal } from '@/services/global-search';
import { resolveSearchRecordLink } from '@/utils/search-record-link';

const props = defineProps({
    modelValue: { type: String, default: '' },
    filters   : { type: Object, default: () => ({}) },
    compact   : { type: Boolean, default: false }, // header variant: no button, wider dropdown
    autofocus : { type: Boolean, default: false }
});

const emit = defineEmits(['update:modelValue', 'onSearch']);

const { t, te, locale } = useI18n();
const localePath = useLocalePath();
const { $appRoutes: appRoutes } = useNuxtApp();
const realm = useRealmConfStore().realmConf?.realm;

const uid = `global-search-${getCurrentInstance().uid}`;
const inputRef = ref();
const rootRef = ref();
const alignRight = ref(true);
const items = ref([]);
const isOpen = ref(false);
const activeIndex = ref(-1);
let requestId = 0;
const DROPDOWN_WIDTH_PX = 416; // 26rem, keep in step with .compact .suggestions

onMounted(() => {
    if (props.autofocus)
        inputRef.value?.focus();
});

const loadSuggestions = debounce(async (text) => {
    const id = ++requestId;

    try {
        const { terms, records } = await suggestGlobal({ text, locale: locale.value, filters: props.filters });

        if (id !== requestId)
            return; // a newer keystroke superseded this response

        items.value = [
            ...terms.map(term => ({ type: 'term', text: term })),
            ...records.map(doc => ({ type: 'record', doc }))
        ];
        activeIndex.value = -1;
        // the compact dropdown is wider than its box: open it leftwards only when there is room
        alignRight.value = !props.compact || (rootRef.value?.getBoundingClientRect().right ?? 0) > DROPDOWN_WIDTH_PX;
        isOpen.value = items.value.length > 0;
    } catch (e) {
        if (id === requestId)
            close();
    }
}, 250);

function close() {
    loadSuggestions.cancel();
    requestId++;
    isOpen.value = false;
    activeIndex.value = -1;
}

function schemaLabel(doc) {
    const key = `recordTypes.${doc.schema_s}`;

    return te(key) ? t(key) : doc.schema_EN_s;
}

function isExternal(doc) {
    return resolveSearchRecordLink(doc, appRoutes, realm).external;
}

function onInput(event) {
    const text = event.target.value;

    emit('update:modelValue', text);
    loadSuggestions(text);
}

// the browser's own clear (x) button fires 'search' with an empty value; Enter is handled by the form
function onNativeSearch(event) {
    if (!event.target.value)
        onSubmit();
}

function onSubmit() {
    close();
    emit('onSearch', props.modelValue);
}

function select(item) {
    close();

    if (item.type === 'term') {
        emit('update:modelValue', item.text);
        emit('onSearch', item.text);
        return;
    }

    const { url, external } = resolveSearchRecordLink(item.doc, appRoutes, realm);

    if (external)
        window.open(url, '_blank', 'noopener');
    else
        navigateTo(localePath(url));
}

function onKeydown(event) {
    if (event.key === 'Escape') {
        close();
        return;
    }

    if (!isOpen.value || !items.value.length)
        return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        activeIndex.value = (activeIndex.value + step + items.value.length) % items.value.length;
    } else if (event.key === 'Enter' && activeIndex.value >= 0) {
        event.preventDefault();
        select(items.value[activeIndex.value]);
    }
}
</script>

<style scoped>
    .suggestions { z-index: 1050; max-height: 24rem; overflow-y: auto; }
    .compact { transition: width .2s ease; }
    .compact:focus-within { width: 19rem !important; }
    .search-icon { position: absolute; left: .25rem; top: 0; bottom: 0; z-index: 5; display: flex; align-items: center;
        padding: 0 .6rem; color: var(--cui-secondary-color, #6c757d); pointer-events: none; }
    .search-go { position: absolute; right: .25rem; top: 50%; transform: translateY(-50%); z-index: 5; width: 1.5rem; height: 1.5rem;
        display: flex; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 50%; font-size: .75rem;
        background: var(--cui-primary, #321fdb); color: #fff; cursor: pointer; }
    .search-go:hover, .search-go:focus-visible { filter: brightness(1.15); }
    .search-input { padding-left: 2.1rem; padding-right: 2.3rem; border-radius: 50rem; background-color: var(--cui-tertiary-bg, #f3f4f7);
        border-color: transparent; transition: width .2s ease, background-color .2s ease, box-shadow .2s ease; }
    .search-input:focus { background-color: var(--cui-body-bg, #fff); border-color: var(--cui-primary, #321fdb); }
    .compact .suggestions { width: 26rem; max-width: 90vw; left: 0; }
    .compact .suggestions.align-right { left: auto; right: 0; }
    .suggestion { cursor: pointer; }
    .suggestion-title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
    .suggestion-meta { opacity: .75; }
</style>
