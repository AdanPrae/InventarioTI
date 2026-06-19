import psycopg2

try:
    conn = psycopg2.connect('dbname=postgres user=postgres password=Pr0y3ct0r0bt1 host=localhost')
    cur = conn.cursor()

    # Find parent accounts
    cur.execute('''
        SELECT a.id, a.account_number 
        FROM itam.accounts a
        WHERE a.account_number LIKE '%-000-000-000'
    ''')
    parents = cur.fetchall()

    for pid, pnum in parents:
        prefix = pnum[:11] # e.g. '620-006-002'
        cur.execute('''
            SELECT COUNT(*) FROM itam.accounts 
            WHERE account_number LIKE %s AND account_number != %s
        ''', (prefix + '%', pnum))
        child_count = cur.fetchone()[0]
        
        if child_count > 0:
            print("Zeroing parent:", pnum)
            cur.execute('UPDATE itam.budgets SET annual_budget = 0 WHERE account_id = %s', (pid,))
            
    # Also zero the grand total '620-006-000-000-000-000'
    cur.execute('''
        UPDATE itam.budgets SET annual_budget = 0 
        WHERE account_id IN (SELECT id FROM itam.accounts WHERE account_number = '620-006-000-000-000-000')
    ''')

    conn.commit()
    print("Budgets corrected.")
except Exception as e:
    print(e)
finally:
    if 'conn' in locals() and conn:
        conn.close()
