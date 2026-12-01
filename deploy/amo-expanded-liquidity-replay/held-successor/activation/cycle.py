"""Production publication ordering with explicit commit-outcome reconciliation.

Only the separately authenticated native owner binds these ports. This module
has no CLI, process execution or permission-file writer. It never opens public
List admission. The rollback-only rehearsal cycle remains a separate source.
"""
import re


def need(ok, reason):
    if not ok:
        raise ValueError(reason)


def pin(value):
    return type(value) is str and re.fullmatch('[a-f0-9]{64}', value) is not None


def evidence(value, *pins):
    return type(value) is dict and value.get('publicationAuthority') is False and all(pin(value.get(k)) for k in pins)


def same_scope(value, hold, qualification):
    return (value.get('holdSha256') == hold['holdSha256'] and value.get('tip') == hold['tip']
            and value.get('qualificationSha256') == qualification['qualificationSha256'])


def complete_cutover(ops):
    """A missing or interrupted writer reply is never classified as rollback.

    Reconciliation uses a new database session and independently checks the full
    expected pointer/catalog generation. After any possible commit, neither an
    old-runtime restore nor an automatic second writer invocation is allowed.
    """
    required = {'verify_window', 'verify_rehearsal', 'capture_incumbent', 'persist_intent', 'budget',
                'make_hold', 'qualify_publication', 'calibrate_held', 'stage_frames', 'close_stage',
                'read_current_capacity', 'install_candidate_runtime', 'run_publication',
                'reconcile_publication', 'verify_no_commit', 'restore_original_runtime',
                'restore_exact_incumbent', 'resume_committed_candidate', 'contain_committed_candidate',
                'record_reconciliation_needed', 'record_terminal'}
    need(type(ops) is dict and set(ops) == required and all(callable(f) for f in ops.values()),
         'Exact authenticated publication ports required')
    intent = incumbent = hold = qualification = installed = reconciliation = None
    hold_may_exist = writer_may_exist = committed = False
    failure = None
    try:
        window = ops['verify_window']()
        need(type(window) is dict and window.get('format') == 'pow-amo-production-owner-window-v1'
             and window.get('mode') == 'publish' and window.get('rehearsalOnly') is False
             and window.get('publicationAuthority') is True and pin(window.get('authoritySha256')),
             'A distinct exact production approval is required')
        rehearsal = ops['verify_rehearsal'](window)
        need(evidence(rehearsal, 'rehearsalEvidenceSha256') and rehearsal.get('rollbackAcknowledged') is True
             and rehearsal.get('runtimeRestored') is True and rehearsal.get('sourceAndPrefixVerified') is True,
             'The successful original rehearsal and current continuation must be reopened')
        incumbent = ops['capture_incumbent'](window)
        need(evidence(incumbent, 'pointerDigestSha256', 'catalogDigestSha256'), 'Original restoration baseline missing')
        intent = ops['persist_intent'](window, incumbent, rehearsal)
        need(evidence(intent, 'intentSha256'), 'Durable publication intent missing')
        ops['budget']('drain')
        hold_may_exist = True
        hold = ops['make_hold'](window, intent, incumbent)
        need(evidence(hold, 'holdSha256') and hold.get('tip') == incumbent.get('tip'), 'Publication hold differs from captured checkpoint')
        ops['budget']('qualify')
        qualification = ops['qualify_publication'](hold, window)
        need(evidence(qualification, 'qualificationSha256')
             and qualification.get('format') == 'pow-amo-production-qualification-terminal-v1'
             and qualification.get('qualified') is True and qualification.get('terminalProved') is True
             and qualification.get('holdSha256') == hold['holdSha256'] and qualification.get('tip') == hold['tip']
             and qualification.get('ownerAuthoritySha256') == window['authoritySha256'],
             'Fresh independently produced publication qualification required')
        ops['budget']('calibrate')
        calibration = ops['calibrate_held'](hold, qualification, window)
        need(evidence(calibration, 'calibrationSha256') and same_scope(calibration, hold, qualification)
             and calibration.get('measuredWhileHeld') is True, 'Exact held physical calibration missing')
        ops['budget']('stage')
        stage = ops['stage_frames'](hold, qualification, window)
        need(evidence(stage, 'requestSha256') and stage.get('result', {}).get('qualificationSha256') == qualification['qualificationSha256'],
             'Publication stage does not match fresh qualification')
        custody = ops['close_stage'](hold, qualification, stage, window)
        need(evidence(custody, 'custodySha256', 'custodyEvidenceSha256')
             and custody.get('qualificationSha256') == qualification['qualificationSha256']
             and custody['custodySha256'] != custody['custodyEvidenceSha256'], 'Independent staged custody missing')
        ops['budget']('size')
        capacity = ops['read_current_capacity'](hold, qualification, custody, window)
        need(evidence(capacity, 'capacitySha256') and capacity.get('fullExactScope') is True
             and capacity.get('available') is True and capacity.get('qualificationSha256') == qualification['qualificationSha256']
             and capacity.get('custodySha256') == custody['custodySha256'], 'Exact current capacity missing')
        # Source installation is inside the existing fence and before the native
        # writer. Its small original-source receipt permits rollback only after
        # independent proof that the database generation did not commit.
        installed = ops['install_candidate_runtime'](hold, qualification, capacity, window)
        need(evidence(installed, 'runtimeReceiptSha256') and installed.get('installed') is True
             and installed.get('servicesStillHeld') is True and installed.get('newListAdmissionClosed') is True
             and installed.get('sourceManifestSha256') == window.get('sourceManifestSha256'),
             'Exact composed candidate runtime was not installed under hold')
        ops['budget']('transaction')
        writer_may_exist = True
        # Deliberately ignore the writer's claimed outcome. Even a successful
        # COMMIT reply needs fresh independent native verification while held.
        ops['run_publication'](hold, qualification, custody, capacity, installed, window, intent)
    except BaseException as error:
        failure = error

    if hold_may_exist:
        # Reconciliation and restart share the original restoration reserve.
        # An expired forward phase must not manufacture a new fifteen minutes.
        try:ops['budget']('restore')
        except BaseException as error:
            ops['record_reconciliation_needed'](intent, hold, qualification, installed, error)
            if failure is not None:
                raise BaseExceptionGroup('Publication failed and recovery interval is unavailable',[failure,error])
            raise

    if writer_may_exist:
        try:
            reconciliation = ops['reconcile_publication'](intent, hold, qualification, installed)
            need(evidence(reconciliation, 'reconciliationSha256') and same_scope(reconciliation, hold, qualification)
                 and reconciliation.get('freshSession') is True
                 and reconciliation.get('outcome') in ('committed', 'not-committed'),
                 'Publication outcome is ambiguous; retain hold for reconciliation')
            committed = reconciliation['outcome'] == 'committed'
            if committed:
                need(reconciliation.get('fullNativePublicationVerified') is True
                     and reconciliation.get('composedRuntimeVerified') is True,
                     'Committed publication or selected runtime was not independently verified')
            else:
                need(reconciliation.get('originalPointersVerified') is True and reconciliation.get('writerProcessesAbsent') is True,
                     'No-commit outcome lacks original pointer and process proof')
        except BaseException as error:
            ops['record_reconciliation_needed'](intent, hold, qualification, installed, error)
            if failure is not None:
                raise BaseExceptionGroup('Publication attempt and independent reconciliation failed', [failure, error])
            raise

    if committed:
        try:
            resumed = ops['resume_committed_candidate'](reconciliation, intent, hold, qualification, installed)
            need(evidence(resumed, 'resumeSha256') and resumed.get('candidateRuntimeReady') is True
                 and resumed.get('canonicalReadersAgree') is True and resumed.get('newListAdmissionClosed') is True
                 and resumed.get('sourceManifestSha256') == installed['sourceManifestSha256'],
                 'Published generation is not ready on the exact candidate runtime')
            terminal = {'format':'pow-amo-native-cutover-terminal-v1', 'committed':True,
                        'qualificationSha256':qualification['qualificationSha256'],
                        'reconciliationSha256':reconciliation['reconciliationSha256'], 'resumeSha256':resumed['resumeSha256'],
                        'writerReplyFailed':failure is not None, 'newListAdmissionClosed':True,
                        'releaseSynchronizationRequired':True, 'publicationAuthority':False}
            receipt = ops['record_terminal'](terminal)
            need(pin(receipt), 'Durable native publication terminal missing')
            return {**terminal, 'terminalSha256':receipt}
        except BaseException as error:
            # This path never calls the incumbent restore function. New native
            # pointers cannot safely be paired with the preceding runtime.
            try:
                ops['contain_committed_candidate'](reconciliation, hold, installed)
            finally:
                ops['record_reconciliation_needed'](intent, hold, qualification, installed, error)
            raise

    if hold_may_exist:
        try:
            proof = ops['verify_no_commit'](intent, hold, qualification, writer_may_exist, reconciliation)
            need(evidence(proof, 'proofSha256') and proof.get('independentNoCommitObserved') is True
                 and proof.get('originalRuntimeSafeToRestore') is True, 'Original runtime is not proved safe to restore')
            # This port must inspect the install journal even when installation
            # raised before returning its receipt. A missing reply is not proof
            # that no source file was replaced.
            ops['restore_original_runtime'](proof, intent, installed)
            restored = ops['restore_exact_incumbent'](proof, intent, hold)
            need(evidence(restored, 'restorationSha256') and restored.get('incumbentRestored') is True
                 and restored.get('productionReady') is True, 'Original runtime restoration is incomplete')
        except BaseException as error:
            ops['record_reconciliation_needed'](intent, hold, qualification, installed, error)
            if failure is not None:
                raise BaseExceptionGroup('Publication refused and original restoration failed', [failure, error])
            raise
    if failure is not None:
        raise failure
    raise ValueError('Publication did not commit; original runtime restored')
