<template>
    <div class="global-search">
        <search-filters :schema-types="GLOBAL_SEARCH_SCHEMAS" :schema-titles="schemaTitles"
            :show-targets="false" :show-goals="false" show-gbf-filters :facet-counts="facetCounts" @on-filter-change="onFilterChange" @on-clear-filter="onClearFilter">
            <template #search>
                <global-search-box v-model="draftQuery" :filters="filters" :autofocus="!query" @on-search="onSearch"></global-search-box>
            </template>
            <template #action-buttons>
                <!-- exports are per record type (each has its own fields), so only offered when one type is selected -->
                <nr7-export v-if="exportSchema === SCHEMAS.NATIONAL_REPORT_7" :search-query="exportSearchQuery" :schema="exportSchema"></nr7-export>
                <export v-else-if="exportSchema" :search-query="exportSearchQuery" :schema="exportSchema"></export>
                <NuxtLink v-if="profileCountry" class="ms-3 align-middle" :to="localePath('/countries/' + profileCountry)">{{ t('countryProfile') }}</NuxtLink>
                <span v-if="loaded && !loading" class="ms-3 align-middle fw-semibold result-count">{{ countLabel }}</span>
            </template>
        </search-filters>

        <pagination v-if="recordCount > 0" :recordCount="recordCount" :recordsPerPage="recordsPerPage"
            :currentPage="currentPage" @on-page-change="onPageChange"
            @on-records-per-page-changed="onRecordsPerPageChanged"></pagination>

        <km-spinner v-if="loading" center></km-spinner>

        <search-result v-if="documents.length" :documents="documents">
            <template #metadata="{ document }">
                <small class="me-2 fs-6">{{ schemaLabel(document) }}</small>|
                <small class="me-2 fs-6" v-if="document.government_EN_s">
                    <!-- the whole result is a link, so the country link navigates from a click handler -->
                    <a href="#" class="country-link" @click.prevent.stop="onCountryClick(document)">{{ document.government_EN_s }}</a> |
                </small>
                <span class="badge me-2" :class="isExternal(document) ? 'bg-info' : 'bg-primary'">{{ t(isExternal(document) ? 'aichiBadge' : 'kmgbfBadge') }}</span>
                <document-dates :published-on="document.recCreationDate" :updated-on="document.recDate"></document-dates>
            </template>
        </search-result>

        <pagination v-if="recordCount > 0" :recordCount="recordCount" :recordsPerPage="recordsPerPage"
            :currentPage="currentPage" @on-page-change="onPageChange"
            @on-records-per-page-changed="onRecordsPerPageChanged"></pagination>

        <CAlert color="info" class="d-flex align-items-center mt-5" v-if="!loading && loaded && !documents.length">
            <font-awesome-icon icon="fa-solid fa-triangle-exclamation" size="2x" />
            <div class="p-2">{{ t('noRecords') }}</div>
        </CAlert>
    </div>
</template>
<i18n src="@/i18n/dist/components/controls/search/global-search.json"></i18n>
<script setup lang="ts">
//@ts-nocheck

import { useRoute, useRouter } from 'vue-router';
import { useRealmConfStore } from '@/stores/realmConf';
import { GLOBAL_SEARCH_SCHEMAS, GLOBAL_SEARCH_EXPORT_SCHEMAS, searchGlobal, exportQuery } from '@/services/global-search';
import { SCHEMAS } from '@/utils/constants';
import { resolveSearchRecordLink } from '@/utils/search-record-link';

const { t, te, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const localePath = useLocalePath();
const { $appRoutes: appRoutes } = useNuxtApp();
const realm = useRealmConfStore().realmConf?.realm;

const query = ref(String(route.query.q || ''));
const draftQuery = ref(query.value);
const filters = ref({});
const documents = ref([]);
const recordCount = ref(0);
const facetCounts = ref(null);
const loading = ref(false);
const loaded = ref(false);
const currentPage = ref(route.query.page ? Number(route.query.page) : 1);
const recordsPerPage = ref(route.query.perPage ? Number(route.query.perPage) : UTILS.ROWS_PER_PAGE_25);
let requestId = 0;

const schemaTitles = computed(() => Object.fromEntries(GLOBAL_SEARCH_SCHEMAS.map(schema => {
    const label = t(`recordTypes.${schema}`);

    return [schema, { en: label, [locale.value]: label }];
})));

const exportSchema = computed(() => {
    const types = filters.value?.recordTypes || [];

    if (recordCount.value > 0 && types.length === 1 && GLOBAL_SEARCH_EXPORT_SCHEMAS.includes(types[0]))
        return types[0];
});

// the country pinned in the filters, when it is the only one
const profileCountry = computed(() => filters.value?.countries?.length === 1 ? filters.value.countries[0] : undefined);

const exportSearchQuery = computed(() => exportQuery({ text: query.value, locale: locale.value, filters: filters.value }));

const countLabel = computed(() => {
    const count = recordCount.value.toLocaleString(locale.value);

    if (query.value)
        return t('resultCountFor', { count, query: query.value }, recordCount.value);

    return t('resultCount', { count }, recordCount.value);
});

function schemaLabel(document) {
    const key = `recordTypes.${document.schema_s}`;

    return te(key) ? t(key) : document.schema_EN_s;
}

function onCountryClick(document) {
    router.push(localePath('/countries/' + document.government_s));
}

function isExternal(document) {
    return resolveSearchRecordLink(document, appRoutes, realm).external;
}

async function updateQueryString() {
    await router.push({
        query: {
            ...route.query,
            q      : query.value || undefined,
            page   : currentPage.value,
            perPage: recordsPerPage.value
        }
    }).catch(() => {});
}

async function loadRecords() {
    const id = ++requestId;
    loading.value = true;

    try {
        const result = await searchGlobal({
            text: query.value, locale: locale.value, filters: filters.value,
            page: currentPage.value, rowsPerPage: recordsPerPage.value
        });

        if (id !== requestId)
            return; // a newer search superseded this one

        documents.value = result.docs;
        recordCount.value = result.numFound;
        facetCounts.value = result.counts;
    } catch (e) {
        if (id !== requestId)
            return;

        documents.value = [];
        recordCount.value = 0;
    } finally {
        if (id === requestId) {
            loading.value = false;
            loaded.value = true;
        }
    }
}

async function onSearch(text) {
    query.value = (text || '').trim();
    currentPage.value = 1;
    await updateQueryString();
    loadRecords();
}

// "Clear filter" also clears the free text; the filters' change event that follows reloads the records
function onClearFilter() {
    query.value      = '';
    draftQuery.value = '';
}

async function onFilterChange(newFilters) {
    const isFirst = !Object.keys(filters.value).length;

    filters.value = newFilters;

    if (!isFirst) {
        currentPage.value = 1;
        await updateQueryString();
    }
    loadRecords();
}

async function onPageChange(page) {
    currentPage.value = page;
    await updateQueryString();
    loadRecords();
}

async function onRecordsPerPageChanged(rows) {
    recordsPerPage.value = rows;
    currentPage.value = 1;
    await updateQueryString();
    loadRecords();
}

// browser back/forward changes the query in the URL without going through onSearch
watch(() => route.query.q, (newQuery) => {
    const text = String(newQuery || '');

    if (text === query.value)
        return;

    query.value = text;
    draftQuery.value = text;
    currentPage.value = 1;
    loadRecords();
});
</script>
