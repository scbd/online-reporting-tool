<script setup lang="ts">
//@ts-nocheck
const { t } = useI18n();
// the router's current route: useRoute() can still hold the previous route when arriving from the list
const router = useRouter();
const code = computed(() => String(router.currentRoute.value.params.code || ''));

useHead({
  title: "ORT Country profile",
});

definePageMeta({
  auth: false,
  roles : []
});
</script>
<i18n src="@/i18n/dist/pages/countries/[code].json"></i18n>
<template>
  <CCard>
    <CCardHeader>
      <CIcon name="cil-flag-alt" /> {{ t('title') }}
    </CCardHeader>
    <CCardBody>
      <km-suspense>
        <country-profile v-if="code" :key="code" :code="code"></country-profile>
      </km-suspense>
    </CCardBody>
  </CCard>
</template>
