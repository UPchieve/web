import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useRoute, useRouter } from 'vue-router'

export function usePagination<T>(
  items: MaybeRefOrGetter<T[]>,
  itemsPerPage: MaybeRefOrGetter<number>
) {
  const route = useRoute()
  const router = useRouter()

  function pageFromUrl() {
    return Math.max(1, parseInt(route.query.page as string) || 1)
  }

  const page = ref(pageFromUrl())
  const totalPages = computed(() =>
    Math.ceil(toValue(items).length / toValue(itemsPerPage))
  )
  const visibleItems = computed(() => {
    const start = (page.value - 1) * toValue(itemsPerPage)
    return toValue(items).slice(start, start + toValue(itemsPerPage))
  })

  watch(
    () => route.query,
    () => {
      page.value = pageFromUrl()
    }
  )

  watch(
    [page, totalPages],
    () => {
      if (!totalPages.value || page.value <= totalPages.value) return
      page.value = totalPages.value
      router
        .replace({ query: { ...route.query, page: page.value } })
        .catch(() => {})
    },
    { flush: 'post', immediate: true }
  )

  return { page, totalPages, visibleItems }
}
