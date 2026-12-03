<script lang="ts">
	import { authClient } from '$lib/auth-client';
	import { hasBankDetails } from '$lib/paymentInfo';

	let { data } = $props();

	type PwKey = 'current' | 'newPw' | 'confirm';

	let pw = $state<Record<PwKey, string>>({ current: '', newPw: '', confirm: '' });
	let error = $state('');
	let success = $state('');
	let loading = $state(false);

	// Per-field password visibility toggles
	let show = $state<Record<PwKey, boolean>>({ current: false, newPw: false, confirm: false });

	// Live hints under the new / confirm fields, shown once the user has typed something
	let tooShort = $derived(pw.newPw.length > 0 && pw.newPw.length < 8);
	let mismatch = $derived(pw.confirm.length > 0 && pw.confirm !== pw.newPw);

	let initials = $derived(
		(data.user?.name ?? data.user?.email ?? '?')
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part: string) => part[0]!.toUpperCase())
			.join('')
	);

	// Bank details are edited in Settings → Payments; this page only summarises them
	let bankOn = $derived(hasBankDetails(data.store ?? {}));
	/** "•••• 4567": enough to recognise the account without printing the whole number */
	function maskedAccount(value: string | null | undefined) {
		const digits = (value ?? '').replace(/\s/g, '');
		return digits.length > 4 ? `•••• ${digits.slice(-4)}` : digits;
	}

	async function handleChangePassword(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		success = '';

		if (!pw.current) { error = 'Enter your current password'; return; }
		if (pw.newPw.length < 8) { error = 'New password must be at least 8 characters'; return; }
		if (pw.newPw !== pw.confirm) { error = 'Passwords do not match'; return; }

		loading = true;
		const result = await authClient.changePassword({
			currentPassword: pw.current,
			newPassword: pw.newPw,
			revokeOtherSessions: false
		});
		loading = false;

		if (result?.error) {
			error = result.error.message ?? 'Failed to change password';
		} else {
			success = 'Password changed successfully';
			pw = { current: '', newPw: '', confirm: '' };
		}
	}
</script>

<svelte:head>
	<title>Account — VendWiz</title>
</svelte:head>

{#snippet passwordField(key: PwKey, id: string, label: string, autocomplete: AutoFill, hint: string, invalid: boolean)}
	<div class="acct-field">
		<label for={id} class="adm-label">{label}</label>
		<div class="acct-pw">
			<input
				{id}
				type={show[key] ? 'text' : 'password'}
				bind:value={pw[key]}
				{autocomplete}
				placeholder="••••••••"
				required
				aria-invalid={invalid}
				aria-describedby={hint ? `${id}-hint` : undefined}
				class:acct-invalid={invalid}
			/>
			<button
				type="button"
				aria-label={show[key] ? 'Hide password' : 'Show password'}
				aria-pressed={show[key]}
				onclick={() => (show[key] = !show[key])}
			>
				{#if show[key]}
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
						<line x1="1" y1="1" x2="23" y2="23" />
					</svg>
				{:else}
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
						<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
						<circle cx="12" cy="12" r="3" />
					</svg>
				{/if}
			</button>
		</div>
		{#if hint}
			<p id="{id}-hint" class="acct-hint" class:acct-hint--bad={invalid}>{hint}</p>
		{/if}
	</div>
{/snippet}

<div class="adm-page adm-page--narrow">
	<div class="adm-head">
		<div>
			<h1 class="adm-title">Account</h1>
			<p class="adm-sub">Your login details, password and where customers' bank transfers go.</p>
		</div>
	</div>

	<!-- Profile -->
	<section class="adm-card">
		<div class="adm-card-body acct-profile">
			<span class="acct-avatar" aria-hidden="true">{initials}</span>
			<div class="acct-profile-text">
				<p class="acct-name">{data.user?.name ?? 'Store owner'}</p>
				<p class="adm-muted acct-email">{data.user?.email}</p>
			</div>
		</div>
	</section>

	<!-- Store payment details: a summary with a link to where they are edited -->
	<section class="adm-card">
		<div class="adm-card-head">
			<div class="acct-head-left">
				<h2 class="adm-card-title">Bank details</h2>
				{#if bankOn}
					<span class="adm-badge adm-badge--green">Bank transfer on</span>
				{:else}
					<span class="adm-badge adm-badge--gray">Not set up</span>
				{/if}
			</div>
			<a href="/admin/settings/payments" class="btn btn-sm {bankOn ? 'btn-secondary' : 'btn-primary'}">
				{bankOn ? 'Edit' : 'Add bank details'}
			</a>
		</div>
		<div class="adm-card-body">
			{#if bankOn}
				<dl class="adm-dl adm-dl--2">
					<div>
						<dt>Bank</dt>
						<dd>{data.store.bankName}</dd>
					</div>
					<div>
						<dt>Account title</dt>
						<dd>{data.store.bankAccountTitle}</dd>
					</div>
					<div class="adm-span-2">
						<dt>Account number</dt>
						<dd class="adm-mono">{maskedAccount(data.store.bankAccountNumber)}</dd>
					</div>
				</dl>
				<p class="adm-small acct-note">Customers can pay by bank transfer at checkout.</p>
			{:else}
				<p class="adm-muted acct-empty">
					Customers can only pay cash on delivery. Add your bank account to let them pay by transfer at checkout.
				</p>
			{/if}
		</div>
	</section>

	<!-- Change password -->
	<section class="adm-card">
		<div class="adm-card-head">
			<h2 class="adm-card-title">Change password</h2>
		</div>
		<form onsubmit={handleChangePassword} novalidate class="adm-card-body acct-form">
			{#if error}
				<div class="adm-alert adm-alert--red" role="alert">{error}</div>
			{/if}
			{#if success}
				<div class="adm-alert adm-alert--green" role="status">{success}</div>
			{/if}

			{@render passwordField('current', 'current-password', 'Current password', 'current-password', '', false)}

			<div class="acct-row">
				{@render passwordField('newPw', 'new-password', 'New password', 'new-password', 'At least 8 characters.', tooShort)}
				{@render passwordField('confirm', 'confirm-password', 'Confirm new password', 'new-password', mismatch ? 'Passwords do not match.' : '', mismatch)}
			</div>

			<div class="acct-actions">
				<button type="submit" disabled={loading} class="btn btn-primary">
					{loading ? 'Saving…' : 'Update password'}
				</button>
			</div>
		</form>
	</section>
</div>

<style>
	.acct-profile {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
	.acct-avatar {
		width: 56px;
		height: 56px;
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 50%;
		background: var(--color-accent);
		color: #ffffff;
		font-size: 1.125rem;
		font-weight: 700;
		letter-spacing: 0.02em;
	}
	.acct-profile-text { min-width: 0; }
	.acct-name {
		margin: 0;
		font-size: 1.0625rem;
		font-weight: 600;
		color: var(--color-text);
	}
	.acct-email {
		margin: 0.15rem 0 0;
		font-size: 0.875rem;
		overflow-wrap: anywhere;
	}

	.acct-head-left {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem;
	}
	.acct-note { margin: 1rem 0 0; }
	.acct-empty { margin: 0; font-size: 0.875rem; line-height: 1.5; }

	.acct-form {
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
	}
	.acct-row {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.1rem;
	}
	.acct-field {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
	.acct-pw { position: relative; }
	.acct-pw input {
		width: 100%;
		height: 40px;
		padding: 0 2.5rem 0 0.875rem;
		border: 1px solid var(--color-border);
		border-radius: 8px;
		font-size: 0.875rem;
		background: #ffffff;
		transition: border-color 0.15s, box-shadow 0.15s;
	}
	.acct-pw input:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-accent) 20%, transparent);
	}
	.acct-pw input.acct-invalid { border-color: #f87171; }
	.acct-pw input.acct-invalid:focus { box-shadow: 0 0 0 3px rgba(248, 113, 113, 0.2); }
	.acct-pw button {
		position: absolute;
		right: 0.5rem;
		top: 50%;
		transform: translateY(-50%);
		display: flex;
		padding: 0.25rem;
		border: none;
		background: none;
		color: var(--color-text-muted);
		cursor: pointer;
		transition: color 0.15s;
	}
	.acct-pw button:hover { color: var(--color-text); }
	.acct-hint {
		margin: 0;
		font-size: 0.75rem;
		color: var(--color-text-muted);
	}
	.acct-hint--bad { color: #b91c1c; }
	.acct-actions {
		display: flex;
		justify-content: flex-end;
		padding-top: 0.25rem;
	}

	@media (max-width: 640px) {
		.acct-row { grid-template-columns: minmax(0, 1fr); }
		.acct-actions .btn { width: 100%; }
	}
</style>
