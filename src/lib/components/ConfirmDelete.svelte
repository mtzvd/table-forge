<script lang="ts">
	import { scene } from '$lib/state/scene.svelte';
	import { saveSceneToStorage } from '$lib/state/persistence';
	import Confirm from './Confirm.svelte';

	const token = $derived(scene.pendingDeleteToken);

	function cancel() {
		scene.cancelDelete();
	}

	function confirm() {
		const id = scene.confirmDelete();
		if (id) saveSceneToStorage();
	}
</script>

<Confirm
	open={token !== null}
	title="Удалить токен?"
	detail={token?.name || 'Без имени'}
	onconfirm={confirm}
	oncancel={cancel}
/>
