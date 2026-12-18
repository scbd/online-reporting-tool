<template>
    <div class="country-list">
        <km-spinner v-if="loading" center></km-spinner>
        <CAlert color="danger" v-else-if="failed">{{ t('loadFailed') }}</CAlert>
        <div v-else>
            <div class="map-section mb-3">
                <div>
                    <div class="d-flex flex-wrap gap-1 mb-2" role="group">
                        <button v-for="m in modes" :key="m" type="button" class="btn btn-sm" :class="mode === m ? 'btn-primary' : 'btn-outline-secondary'" @click="mode = m">
                            {{ t(m === 'all' ? 'modeAll' : `rows.${m}`) }}
                        </button>
                    </div>
                    <un-map :key="mode" :country-colors="countryColors" :zoom="0.8" eu-flag-top :country-popup="countryPopup" @country-click="openCountry" @popup-navigate="navigateTo"></un-map>
                </div>
                <div class="records-panel">
                    <h4 class="fs-6">{{ t('nationalRecords') }}</h4>
                    <div v-for="row in COUNTRY_PROFILE_ROWS" :key="row.key" class="d-flex align-items-center my-2 cursor-pointer" @click="sortBy(row.key); mode = row.key">
                        <span class="badge bg-dark me-2 total-badge">{{ totals[row.key].toLocaleString(locale) }}</span>
                        <span>{{ t(`rows.${row.key}`) }}</span>
                    </div>
                </div>
            </div>

            <div class="list-toolbar d-flex flex-wrap align-items-center gap-2 mb-2 p-2 rounded">
                <div class="input-group input-group-sm search-box">
                    <span class="input-group-text"><font-awesome-icon icon="fa-solid fa-magnifying-glass" /></span>
                    <input v-model="filterText" type="search" class="form-control" :placeholder="t('searchCountries')" :aria-label="t('searchCountries')">
                </div>
                <label class="d-flex align-items-center gap-2 mb-0 small text-muted">
                    {{ t('sortBy') }}
                    <select v-model="sortChoice" class="form-select form-select-sm w-auto">
                        <option value="name:asc">{{ t('sortNameAsc') }}</option>
                        <option value="name:desc">{{ t('sortNameDesc') }}</option>
                        <option v-for="row in COUNTRY_PROFILE_ROWS" :key="row.key" :value="row.key + ':desc'">{{ t('sortMost', { type: t(`rows.${row.key}`) }) }}</option>
                    </select>
                </label>
                <span class="ms-auto small text-muted">{{ t('countryCount', { count: list.length }, list.length) }}</span>
            </div>

            <div class="row fw-semibold border-bottom p-2 text-center">
                <div class="col-4 text-start">{{ t('country') }}</div>
                <div v-for="row in COUNTRY_PROFILE_ROWS" :key="row.key" class="col cursor-pointer" @click="sortBy(row.key)">{{ t(`rows.${row.key}`) }}</div>
            </div>
            <div v-if="!list.length" class="p-3 text-muted">{{ t('noCountries') }}</div>
            <NuxtLink v-for="country in list" :key="country.code" :to="localePath('/countries/' + country.code.toLowerCase())" class="row border-bottom p-2 text-center unset-anchor country-row">
                <div class="col-4 text-start fs-5">{{ country.name }}</div>
                <div v-for="row in COUNTRY_PROFILE_ROWS" :key="row.key" class="col align-self-center">
                    <span class="badge" :class="country.counts[row.key] ? 'bg-success' : 'bg-light text-muted'">{{ country.counts[row.key] }}</span>
                </div>
            </NuxtLink>
        </div>
    </div>
</template>
<i18n src="@/i18n/dist/components/controls/country/country-list.json"></i18n>
<script setup lang="ts">
//@ts-nocheck
import { useCountriesStore } from '@/stores/countries';
import { COUNTRY_PROFILE_ROWS, countRecordsByCountry } from '@/services/global-search';

const { t, locale } = useI18n();
const localePath = useLocalePath();
const countriesStore = useCountriesStore();

const byCode3 = computed(() => Object.fromEntries(countries.value.filter(c => c.code3).map(c => [c.code3, c])));

const escapeHtml = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// hover card: the country name links to its profile, each record type with records links to the search
function countryPopup(code3) {
    const country = byCode3.value[code3];

    if (!country)
        return;

    const code     = country.code.toLowerCase();
    const profile  = localePath('/countries/' + code);
    const lines    = COUNTRY_PROFILE_ROWS.map(row => {
        const label = escapeHtml(t(`rows.${row.key}`));
        const count = country.counts[row.key];
        const query = new URLSearchParams([['countries', code], ...row.schemas.map(schema => ['recordTypes', schema])]);
        const link  = `<a data-nav href="${escapeHtml(localePath('/search') + '?' + query)}">${label}</a>`;

        return `<div class="d-flex justify-content-between"><span>${count ? link : label}</span><strong class="ms-3">${count}</strong></div>`;
    }).join('');

    return `<div class="country-popup"><a data-nav class="fw-bold" href="${escapeHtml(profile)}">${escapeHtml(country.name)}</a><hr class="my-1">${lines}</div>`;
}

function openCountry(code3) {
    const country = byCode3.value[code3];

    if (country)
        navigateTo(localePath('/countries/' + country.code.toLowerCase()));
}

const modes = ['all', ...COUNTRY_PROFILE_ROWS.map(r => r.key)];

const loading = ref(true);
const failed = ref(false);
const countries = ref([]);
const mode = ref('all');
const filterText = ref('');
const sortKey = ref('name');
const sortDesc = ref(false);

const totals = computed(() => Object.fromEntries(COUNTRY_PROFILE_ROWS.map(row =>
    [row.key, countries.value.reduce((sum, c) => sum + c.counts[row.key], 0)])));

const countryColors = computed(() => countries.value.flatMap(c => {
    const shade = (mode.value === 'all' ? c.hasRecords : c.counts[mode.value]) ? CBD_GREEN : '';

    return shade && c.code3 ? [{ code3: c.code3, color: shade }] : [];
}));

const list = computed(() => {
    const text = filterText.value.trim().toLowerCase();
    const direction = sortDesc.value ? -1 : 1;

    return countries.value
        .filter(c => !text || c.name.toLowerCase().includes(text))
        .sort((a, b) => sortKey.value === 'name'
            ? direction * a.name.localeCompare(b.name, locale.value)
            : direction * (a.counts[sortKey.value] - b.counts[sortKey.value]) || a.name.localeCompare(b.name, locale.value));
});

// the toolbar's sort menu, kept in step with sortKey/sortDesc (the column headers change them too)
const sortChoice = computed({
    get: () => `${sortKey.value}:${sortDesc.value ? 'desc' : 'asc'}`,
    set: (value) => {
        const [key, direction] = value.split(':');

        sortKey.value  = key;
        sortDesc.value = direction === 'desc';
    }
});

function sortBy(key) {
    sortDesc.value = sortKey.value === key ? !sortDesc.value : key !== 'name';
    sortKey.value = key;
}

onMounted(async () => {
    try {
        const [, counts] = await Promise.all([countriesStore.loadCountries(), countRecordsByCountry()]);

        countries.value = countriesStore.countries.map(country => {
            const rowCounts = Object.fromEntries(COUNTRY_PROFILE_ROWS.map(row => [row.key, counts[country.code.toLowerCase()]?.[row.key] || 0]));

            return {
                code    : country.code,
                code3   : country.code3,
                name    : lstring(country.name, locale.value),
                counts  : rowCounts,
                hasRecords: Object.values(rowCounts).some(n => n > 0)
            };
        });
    } catch (e) {
        failed.value = true;
    } finally {
        loading.value = false;
    }
});
</script>
<style scoped>
.map-section { position: relative; }
.records-panel { background: var(--cui-body-bg, #fff); border: 1px solid var(--cui-border-color, #ddd); border-radius: .5rem; padding: .75rem 1rem; margin-top: .75rem; }
@media (min-width: 768px) {
    .records-panel { position: absolute; right: 12px; top: 46px; width: 14rem; margin-top: 0; z-index: 2; }
}
.map-section :deep(#map), .map-section :deep(.map) { height: 520px; }
.list-toolbar { background: var(--cui-tertiary-bg, #f3f4f7); }
.search-box { width: 16rem; max-width: 100%; }
.cursor-pointer { cursor: pointer; }
.total-badge { min-width: 3.5rem; }
.country-row:hover { background: var(--cui-tertiary-bg, #f3f4f7); }
</style>
