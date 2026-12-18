<script setup lang="ts">
//@ts-nocheck
const { t } = useI18n();

useHead({
  title: "ORT Country profiles",
});

definePageMeta({
  auth: false,
  roles : []
});
</script>
<i18n src="@/i18n/dist/pages/countries/index.json"></i18n>
<template>
  <CCard>
    <CCardHeader>
      <CIcon name="cil-flag-alt" /> {{ t('title') }}
    </CCardHeader>
    <CCardBody>
      <km-suspense>
        <country-list></country-list>
      </km-suspense>
    </CCardBody>
  </CCard>
</template>
