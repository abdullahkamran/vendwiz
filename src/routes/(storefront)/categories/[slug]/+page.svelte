<script lang="ts">
  // The product list page, shown with this category pinned (it reads data.category)
  import ProductsPage from '../../products/+page.svelte';

  let { data }: { data: import('./$types').PageData } = $props();
</script>

<ProductsPage {data} />
